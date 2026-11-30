# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["torch==2.14.1", "transformers==5.18.0", "peft==0.22.0", "soundfile==0.14.0", "numpy==2.5.5"]
# ///
"""Shared helpers for the learner speech models (lane L1a, run TN-03).

Everything heavy (weights, caches, run outputs) lives under $LEARNER_DATA
(default /Users/hrishikesh/code/tutor-nani-bharat-data), never in the repo.

    uv run scripts/learner/common.py fetch small base vaani ggml-small
    uv run scripts/learner/common.py check          # manifest counts per split
"""
from __future__ import annotations

import csv
import datetime as dt
import json
import os
import random
import re
import sys
import time
import unicodedata
from pathlib import Path

DATA = Path(os.environ.get("LEARNER_DATA", "/Users/hrishikesh/code/tutor-nani-bharat-data"))
os.environ.setdefault("HF_HOME", str(DATA / "hf"))
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")

MANIFEST = DATA / "manifest" / "clips.csv"
READY = DATA / "manifest" / "READY"
RUNS = DATA / "runs"
MODELS = DATA / "models"
LOGS = DATA / "logs"
KID = MODELS / "kid"

HF_MODELS = {
    "small": "openai/whisper-small",
    "base": "openai/whisper-base",
    "vaani": "ARTPARK-IISc/whisper-small-vaani-hindi",
}
# Only what transformers needs: configs, tokenizer and processor files, and the one
# safetensors file. Never the flax, tf or pytorch_model.bin copies.
HF_ALLOW = ["*.json", "*.txt", "model.safetensors"]
GGML = {"ggml-small": "ggml-small.bin"}  # from ggerganov/whisper.cpp, fp16, 488 MB

SPLITS = {"asr", "extra", "judge", "dev", "test"}
TRAIN_OK = {"asr", "extra"}          # the only splits the speech model may train on
NEVER_TRAIN = {"test", "judge"}      # asserted in train_kid.py
LANG_TOKEN = {"en": "<|en|>", "hi": "<|hi|>"}


# ---------------------------------------------------------------- manifest

def load_manifest(path: Path | None = None, splits=None, langs=None, items=None,
                  correct=None, heldout=None, limit=None, require_ready=True, classes=None):
    """Rows of clips.csv as dicts, filtered. `splits`, `langs`, `items`, `classes` are
    iterables or comma strings (classes also as ranges, "1-3"); `correct`/`heldout` are
    0/1 or None (both)."""
    path = Path(path) if path else MANIFEST
    if require_ready and not (path.parent / "READY").exists():
        sys.exit(f"manifest not ready: {path.parent / 'READY'} is missing (lane L0 writes it)")
    splits, langs, items = _set(splits), _set(langs), _set(items)
    classes = _classes(classes)
    base = path.parent.parent if path.parent.name == "manifest" else path.parent
    rows = []
    with open(path, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if splits and r["split"] not in splits:
                continue
            if langs and r["lang"] not in langs:
                continue
            if items and r["item"] not in items:
                continue
            if classes and int(float(r["class"])) not in classes:
                continue
            r["is_correct"] = int(r["is_correct"])
            r["prompt_heldout"] = int(r["prompt_heldout"])
            r["duration"] = float(r["duration"])
            if correct is not None and r["is_correct"] != int(correct):
                continue
            if heldout is not None and r["prompt_heldout"] != int(heldout):
                continue
            r["wav_path"] = str((base / r["wav"]).resolve()) if not os.path.isabs(r["wav"]) else r["wav"]
            rows.append(r)
    if limit:
        rows = rows[: int(limit)]
    return rows


def _set(v):
    if v is None or v == "" or v == "all":
        return None
    if isinstance(v, str):
        v = [x.strip() for x in v.split(",") if x.strip()]
    v = set(v)
    return None if not v or "all" in v else v


def _classes(v):
    """"1-3", "4,5", [1, 2] or None -> a set of ints or None (all)."""
    v = _set(v if v is None or not isinstance(v, (list, tuple, set)) else [str(x) for x in v])
    if not v:
        return None
    out = set()
    for x in v:
        if "-" in x:
            a, b = x.split("-", 1)
            out.update(range(int(a), int(b) + 1))
        else:
            out.add(int(x))
    return out


def assert_trainable(rows, allowed=TRAIN_OK):
    bad = [r["clip_id"] for r in rows if r["split"] in NEVER_TRAIN or r["split"] not in allowed]
    assert not bad, f"refusing to train on {len(bad)} test/judge/other clips, e.g. {bad[:3]}"


# ---------------------------------------------------------------- run files

class JsonlRun:
    """Append-only JSONL, one row per clip, resumable by clip_id."""

    def __init__(self, name: str, folder: Path = RUNS):
        folder.mkdir(parents=True, exist_ok=True)
        self.path = folder / f"{name}.jsonl"
        self.done: set[str] = set()
        if self.path.exists():
            good = []
            with open(self.path, encoding="utf-8") as f:
                for line in f:
                    try:
                        row = json.loads(line)
                    except ValueError:
                        continue  # a half-written last line from a crash
                    self.done.add(row["clip_id"])
                    good.append(line if line.endswith("\n") else line + "\n")
            with open(self.path, "w", encoding="utf-8") as f:
                f.writelines(good)
        self.f = open(self.path, "a", encoding="utf-8")

    def write(self, row: dict):
        self.f.write(json.dumps(row, ensure_ascii=False) + "\n")
        self.f.flush()
        self.done.add(row["clip_id"])

    def close(self):
        self.f.close()


# ---------------------------------------------------------------- text and CER

def _norm_local(s: str, lang: str = "en") -> str:
    s = unicodedata.normalize("NFC", s or "").lower()
    s = "".join(ch if not unicodedata.category(ch).startswith(("P", "S")) else " " for ch in s)
    return re.sub(r"\s+", " ", s).strip()


def _pick_norm():
    """Lane L0's normalize.norm_text(s, lang) is the scoring of record (CONTRACTS.md); use
    it when present and it behaves like that, else the simple local fallback. Training
    CER only needs to rank checkpoints, so either is fine there."""
    if os.environ.get("LEARNER_NORM") == "local":
        return _norm_local, "local"
    try:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from normalize import norm_text  # type: ignore
        if isinstance(norm_text("Cat.", "en"), str) and isinstance(norm_text("नानी", "hi"), str):
            return (lambda s, lang="en": norm_text(s or "", lang)), "normalize.norm_text"
    except Exception:
        pass
    return _norm_local, "local"


norm, NORM_SOURCE = _pick_norm()


def edit_distance(a, b) -> int:
    if len(a) < len(b):
        a, b = b, a
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def cer_parts(ref: str, hyp: str, lang: str = "en"):
    """(edits, ref_len) on normalised text with spaces removed; sum both for corpus CER."""
    r, h = norm(ref, lang).replace(" ", ""), norm(hyp, lang).replace(" ", "")
    return edit_distance(r, h), max(1, len(r))


def score(triples):
    """triples: iterable of (ref, hyp, lang) -> dict(cer, em, n). Corpus CER."""
    e = n = em = k = 0
    for ref, hyp, lang in triples:
        a, b = cer_parts(ref, hyp, lang)
        e += a
        n += b
        em += int(norm(ref, lang) == norm(hyp, lang))
        k += 1
    return {"cer": round(e / n, 4) if n else None, "em": round(em / k, 4) if k else None, "n": k}


# ---------------------------------------------------------------- audio, device, models

def load_wav(path: str):
    import numpy as np
    import soundfile as sf
    x, sr = sf.read(path, dtype="float32", always_2d=False)
    if x.ndim > 1:
        x = x.mean(axis=1)
    assert sr == 16000, f"{path}: {sr} Hz, expected 16000"
    return np.ascontiguousarray(x, dtype=np.float32)


def device():
    import torch
    return torch.device("mps" if torch.backends.mps.is_available() else "cpu")


def sync(dev):
    import torch
    if dev.type == "mps":
        torch.mps.synchronize()


def hf_path(name: str) -> str:
    """Local folder of a Hugging Face model, downloading only HF_ALLOW files once."""
    from huggingface_hub import snapshot_download
    repo = HF_MODELS.get(name, name)
    try:
        return snapshot_download(repo, allow_patterns=HF_ALLOW, local_files_only=True)
    except Exception:
        return snapshot_download(repo, allow_patterns=HF_ALLOW)


def ggml_path(name: str = "ggml-small") -> str:
    p = MODELS / GGML[name]
    if not p.exists():
        from huggingface_hub import hf_hub_download
        MODELS.mkdir(parents=True, exist_ok=True)
        hf_hub_download("ggerganov/whisper.cpp", GGML[name], local_dir=str(MODELS))
    return str(p)


def special_ids(tok, lang: str):
    c = tok.convert_tokens_to_ids
    return {
        "sot": c("<|startoftranscript|>"), "lang": c(LANG_TOKEN[lang]),
        "transcribe": c("<|transcribe|>"), "notimestamps": c("<|notimestamps|>"),
        "eot": c("<|endoftext|>"),
    }


def text_ids(tok, text: str):
    """Token ids of a reference text the way Whisper writes it: a leading space, no specials."""
    return tok.encode(" " + text.strip(), add_special_tokens=False)


# ---------------------------------------------------------------- the speech model (shared by
# asr_hf.py, train_kid.py and serve.py, so all three load and decode the same way)

DTYPES = {"fp16": "float16", "fp32": "float32", "bf16": "bfloat16"}


def load_asr(model: str = "small", adapter: str | None = None, dtype: str = "fp16", merge: bool = True,
             dev=None):
    """(model, processor, device) ready for greedy_batch. `adapter` is a peft LoRA folder;
    it is merged into the weights in memory (never saved). The generation config always
    comes from the base OpenAI checkpoint when the model lacks the language table (Vaani)."""
    import torch
    from transformers import GenerationConfig, WhisperForConditionalGeneration, WhisperProcessor
    dev = dev or device()
    path = hf_path(model)
    processor = WhisperProcessor.from_pretrained(path)
    m = WhisperForConditionalGeneration.from_pretrained(path, dtype=torch.float32)
    if not getattr(m.generation_config, "lang_to_id", None):
        m.generation_config = GenerationConfig.from_pretrained(hf_path("small"))
    if adapter:
        from peft import PeftModel
        m = PeftModel.from_pretrained(m, adapter)
        if merge:
            m = m.merge_and_unload()
    m = m.to(dev, dtype=getattr(torch, DTYPES[dtype]))
    m.eval()
    return m, processor, dev


def features(processor, wavs, dev, dtype):
    import torch
    x = processor.feature_extractor(wavs, sampling_rate=16000, return_tensors="pt").input_features
    return x.to(dev, dtype=dtype if isinstance(dtype, torch.dtype) else getattr(torch, DTYPES[dtype]))


def greedy_batch(model, processor, feats, lang: str, max_new_tokens: int = 96):
    """The one decoding used everywhere (the fair H1 comparison): greedy, no prompt, no
    timestamps, task transcribe, the language token forced. Returns (texts, token id lists)."""
    import torch
    with torch.inference_mode():
        out = model.generate(input_features=feats, language=lang, task="transcribe",
                             return_timestamps=False, do_sample=False, num_beams=1,
                             max_new_tokens=max_new_tokens)
    seqs = out if torch.is_tensor(out) else out["sequences"]
    eot = processor.tokenizer.convert_tokens_to_ids("<|endoftext|>")
    ids = [[int(t) for t in s.tolist() if int(t) < eot] for s in seqs]  # text tokens only
    texts = [processor.tokenizer.decode(x, skip_special_tokens=True).strip() for x in ids]
    return texts, ids


def ll_features(model, processor, feats, lang: str, targets: list[str], decodes: list[list[int]]):
    """Teacher-forced log-likelihood (natural log) of each target text and of the model's own
    free decode, with the same prefix <|sot|><|lang|><|transcribe|><|notimestamps|> and the
    end token counted. One encoder pass, one decoder pass for both. Returns a dict per clip."""
    import torch
    from transformers.modeling_outputs import BaseModelOutput
    tok = processor.tokenizer
    sp = special_ids(tok, lang)
    prefix = [sp["sot"], sp["lang"], sp["transcribe"], sp["notimestamps"]]
    tgt = [text_ids(tok, t) for t in targets]
    seqs = [prefix + t + [sp["eot"]] for t in tgt] + [prefix + d + [sp["eot"]] for d in decodes]
    L = max(len(s) for s in seqs)
    ids = torch.full((len(seqs), L), sp["eot"], dtype=torch.long)
    mask = torch.zeros((len(seqs), L - 1), dtype=torch.bool)
    for i, s in enumerate(seqs):
        ids[i, : len(s)] = torch.tensor(s)
        mask[i, len(prefix) - 1: len(s) - 1] = True
    ids, mask = ids.to(feats.device), mask.to(feats.device)
    with torch.inference_mode():
        enc = model.get_encoder()(feats).last_hidden_state
        enc2 = torch.cat([enc, enc], 0)
        logits = model(encoder_outputs=BaseModelOutput(last_hidden_state=enc2),
                       decoder_input_ids=ids[:, :-1]).logits.float()
        lp = torch.log_softmax(logits, -1).gather(-1, ids[:, 1:, None]).squeeze(-1)
        lp = (lp * mask).sum(1).cpu().tolist()
    n = mask.sum(1).cpu().tolist()
    B = len(targets)
    out = []
    for i in range(B):
        ts, tn, ds, dn = lp[i], n[i], lp[B + i], n[B + i]
        out.append({"ll_tgt_sum": round(ts, 4), "ll_tgt_mean": round(ts / tn, 4), "n_tgt": tn,
                    "ll_dec_sum": round(ds, 4), "ll_dec_mean": round(ds / dn, 4), "n_dec": dn,
                    "ll_diff_sum": round(ts - ds, 4), "ll_diff_mean": round(ts / tn - ds / dn, 4)})
    return out


# ---------------------------------------------------------------- time and disk

def deadline(hhmm: str | None):
    """Local datetime for HH:MM. A time earlier today counts as passed (returns it, so the
    caller stops at once) unless it is more than 12 hours ago, then it means tomorrow."""
    if not hhmm:
        return None
    h, m = (int(x) for x in hhmm.split(":"))
    now = dt.datetime.now()
    t = now.replace(hour=h, minute=m, second=0, microsecond=0)
    if t <= now and (now - t).total_seconds() > 12 * 3600:
        t += dt.timedelta(days=1)
    return t


def disk_free_gb(path: Path = DATA) -> float:
    st = os.statvfs(path)
    return st.f_bavail * st.f_frsize / 1e9


def check_disk(floor_gb: float | None = None):
    """Stop before a job when free space is under the run's floor (10 GB, TN-03 §2).
    LEARNER_DISK_FLOOR overrides it (the Coordinator's call; these jobs write only KB of
    JSONL and a 28 MB adapter)."""
    floor_gb = float(os.environ.get("LEARNER_DISK_FLOOR", 10.0)) if floor_gb is None else floor_gb
    free = disk_free_gb()
    if free < floor_gb:
        sys.exit(f"disk floor: {free:.1f} GB free < {floor_gb} GB")
    return free


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def stratified_sample(rows, keys, n, seed=0):
    """Round-robin over groups keyed by `keys` so every group is represented."""
    groups = {}
    for r in rows:
        groups.setdefault(tuple(r[k] for k in keys), []).append(r)
    rng = random.Random(seed)
    order = sorted(groups)
    for k in order:
        rng.shuffle(groups[k])
    out, i = [], 0
    while len(out) < n and any(groups.values()):
        k = order[i % len(order)]
        if groups[k]:
            out.append(groups[k].pop())
        i += 1
    return out


# ---------------------------------------------------------------- CLI

def main(argv):
    if not argv or argv[0] not in {"fetch", "check"}:
        sys.exit(__doc__)
    if argv[0] == "fetch":
        for name in argv[1:] or ["small", "base", "vaani", "ggml-small"]:
            log("fetch", name, "->", ggml_path(name) if name in GGML else hf_path(name))
        log(f"disk free {disk_free_gb():.1f} GB")
    else:
        rows = load_manifest(require_ready=False)
        from collections import Counter
        c = Counter((r["split"], r["lang"], r["item"]) for r in rows)
        for k in sorted(c):
            print(*k, c[k])
        print("clips", len(rows), "children", len({r["child"] for r in rows}))


if __name__ == "__main__":
    main(sys.argv[1:])
