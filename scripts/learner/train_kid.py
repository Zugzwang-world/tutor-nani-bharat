# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["torch==2.14.1", "transformers==5.18.0", "peft==0.22.0", "soundfile==0.14.0", "numpy==2.5.5"]
# ///
"""The Kid ASR head: LoRA on whisper-small (TN-03 §4.4, C1, C2).

LoRA (peft) on every attention projection, q, k, v and out, in the encoder and in the
decoder (self and cross attention). Trains only on clips read correctly
(is_correct=1) of prompts not held out (prompt_heldout=0) from the `asr` split (plus
`extra` with --use-extra). The text is que_text with a leading space, the language token
per item, no timestamps; the loss covers the text and the end token only.

It never loads test or judge clips (asserted). It checkpoints the adapter (never the full
model) and the optimiser to <out>/last every few minutes and at the deadline, evaluates a
fixed dev subset (correct readings, both languages, seen and unseen prompts) every
--eval-minutes, keeps <out>/best by dev CER, stops early after --patience evaluations with
no gain, and resumes from <out>/last when restarted.

    uv run scripts/learner/train_kid.py --timing 50 --precision half      # C1 timing
    uv run scripts/learner/train_kid.py --stop-at 06:30                    # the real run
    uv run scripts/learner/train_kid.py --model base --stop-at 06:30       # if small does not fit

Log: $DATA/models/kid/<model>-train.csv (step, loss, lr, sec_per_step, dev CER...).
"""
from __future__ import annotations

import argparse
import contextlib
import csv
import datetime as dt
import json
import math
import os
import random
import shutil
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common  # noqa: E402

import numpy as np  # noqa: E402
import torch  # noqa: E402
from torch.utils.data import DataLoader, Dataset, Sampler  # noqa: E402

TARGETS = ["q_proj", "k_proj", "v_proj", "out_proj"]  # every attention projection, encoder and decoder
CSV_COLS = ["time", "step", "epoch", "clips_seen", "loss", "lr", "sec_per_step", "scale",
            "dev_cer", "dev_em", "dev_cer_seen", "dev_cer_unseen", "dev_cer_en", "dev_cer_hi", "dev_n", "eval_s", "note"]


def parse():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--model", default="small", choices=["small", "base"])
    p.add_argument("--manifest")
    p.add_argument("--out", help="default $DATA/models/kid/<model>")
    p.add_argument("--use-extra", action="store_true", help="also train on the class 4-5 `extra` pool")
    p.add_argument("--batch", type=int, default=16)
    p.add_argument("--lr", type=float, default=5e-4)
    p.add_argument("--warmup", type=int, default=50, help="steps")
    p.add_argument("--min-lr-frac", type=float, default=0.1)
    p.add_argument("--weight-decay", type=float, default=0.01)
    p.add_argument("--rank", type=int, default=32)
    p.add_argument("--alpha", type=int, default=64)
    p.add_argument("--dropout", type=float, default=0.05)
    p.add_argument("--precision", default="half", choices=["half", "amp16", "ampbf16", "bf16", "fp32"],
                   help="half: frozen base in fp16, LoRA in fp32, dynamic loss scaling; amp*: fp32 weights + "
                        "autocast; bf16: frozen base in bf16; fp32: no autocast")
    p.add_argument("--epochs", type=float, default=6, help="upper bound; the deadline usually stops first")
    p.add_argument("--stop-at", help="HH:MM local time: final checkpoint and eval finish by then")
    p.add_argument("--eval-minutes", type=float, default=20)
    p.add_argument("--save-minutes", type=float, default=5)
    p.add_argument("--dev-n", type=int, default=320)
    p.add_argument("--patience", type=int, default=4)
    p.add_argument("--min-delta", type=float, default=0.002, help="absolute dev CER gain that counts")
    p.add_argument("--workers", type=int, default=3)
    p.add_argument("--spec-augment", action="store_true", help="off by default (short run)")
    p.add_argument("--no-grad-ckpt", action="store_true", help="turn off gradient checkpointing (needs >24 GB)")
    p.add_argument("--seed", type=int, default=0)
    p.add_argument("--timing", type=int, default=0, metavar="N", help="time N steps after 3 warm-up steps, then exit")
    p.add_argument("--window", default="04:15-06:30", help="for --timing: the planned training window")
    p.add_argument("--max-label", type=int, default=128)
    return p.parse_args()


# ---------------------------------------------------------------- data

class Clips(Dataset):
    def __init__(self, rows, processor, max_label):
        common.assert_trainable(rows)  # never test or judge
        self.rows, self.fe, tok = rows, processor.feature_extractor, processor.tokenizer
        self.dec, self.lab = [], []
        for r in rows:
            sp = common.special_ids(tok, r["lang"])
            text = common.text_ids(tok, r["que_text"])[: max_label - 5]
            ids = [sp["sot"], sp["lang"], sp["transcribe"], sp["notimestamps"]] + text + [sp["eot"]]
            self.dec.append(ids[:-1])
            self.lab.append([-100, -100, -100] + text + [sp["eot"]])
        self.pad = common.special_ids(tok, "en")["eot"]

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, i):
        wav = common.load_wav(self.rows[i]["wav_path"])
        feats = self.fe(wav, sampling_rate=16000, return_tensors="np").input_features[0]
        return feats.astype(np.float32), self.dec[i], self.lab[i]


def collate(batch, pad):
    feats = torch.from_numpy(np.stack([b[0] for b in batch]))
    L = max(len(b[1]) for b in batch)
    dec = torch.full((len(batch), L), pad, dtype=torch.long)
    lab = torch.full((len(batch), L), -100, dtype=torch.long)
    for i, (_, d, l) in enumerate(batch):
        dec[i, : len(d)] = torch.tensor(d)
        lab[i, : len(l)] = torch.tensor(l)
    return feats, dec, lab


class Collate:
    def __init__(self, pad):
        self.pad = pad

    def __call__(self, batch):
        return collate(batch, self.pad)


class Resumable(Sampler):
    """A fixed permutation per epoch (seed + epoch), started at `start` on resume."""

    def __init__(self, n, seed, epoch, start):
        self.order = list(range(n))
        random.Random(seed * 1000 + epoch).shuffle(self.order)
        self.order = self.order[start:]

    def __iter__(self):
        return iter(self.order)

    def __len__(self):
        return len(self.order)


# ---------------------------------------------------------------- model

def build(a, dev):
    from peft import LoraConfig, get_peft_model
    from transformers import WhisperForConditionalGeneration, WhisperProcessor
    path = common.hf_path(a.model)
    processor = WhisperProcessor.from_pretrained(path)
    model = WhisperForConditionalGeneration.from_pretrained(path, dtype=torch.float32)
    if a.spec_augment:
        model.config.apply_spec_augment = True
        model.config.mask_time_prob, model.config.mask_time_length = 0.05, 10
        model.config.mask_feature_prob, model.config.mask_feature_length = 0.05, 10
    if not a.no_grad_ckpt:
        # MPS SDPA keeps each encoder layer's 1500x1500 attention for backward: batch 8 took
        # 24 GB and swapped. Recompute per layer instead (non-reentrant: no input grads needed).
        model.gradient_checkpointing_enable(gradient_checkpointing_kwargs={"use_reentrant": False})
    base_dtype = {"half": torch.float16, "bf16": torch.bfloat16}.get(a.precision, torch.float32)
    model = model.to(dtype=base_dtype)
    cfg = LoraConfig(r=a.rank, lora_alpha=a.alpha, lora_dropout=a.dropout, target_modules=TARGETS, bias="none")
    model = get_peft_model(model, cfg)  # adapter weights stay fp32 (autocast_adapter_dtype)
    for p_ in model.parameters():
        if p_.requires_grad:
            p_.data = p_.data.float()
    model.to(dev)
    model.train()  # from_pretrained returns eval mode: no checkpointing, no LoRA dropout
    n_train = sum(p_.numel() for p_ in model.parameters() if p_.requires_grad)
    n_all = sum(p_.numel() for p_ in model.parameters())
    return model, processor, base_dtype, n_train, n_all


def autocast(a, dev):
    if a.precision == "amp16":
        return torch.autocast(device_type=dev.type, dtype=torch.float16)
    if a.precision == "ampbf16":
        return torch.autocast(device_type=dev.type, dtype=torch.bfloat16)
    return contextlib.nullcontext()


class Scaler:
    """Dynamic loss scaling for fp16 (half, amp16): skip a step with non-finite grads and
    halve the scale; double it after 200 clean steps."""

    def __init__(self, on, scale=2.0 ** 12):
        self.on, self.scale, self.good = on, (scale if on else 1.0), 0

    def step(self, params, opt):
        if self.on:
            for p_ in params:
                if p_.grad is not None:
                    p_.grad.div_(self.scale)
        grads = [p_.grad for p_ in params if p_.grad is not None]
        norm = torch.nn.utils.clip_grad_norm_(params, 1.0)
        if not torch.isfinite(norm):
            opt.zero_grad(set_to_none=True)
            if self.on:
                self.scale /= 2
                self.good = 0
            return False
        opt.step()
        opt.zero_grad(set_to_none=True)
        if self.on:
            self.good += 1
            if self.good >= 200:
                self.scale, self.good = min(self.scale * 2, 2.0 ** 16), 0
        return bool(grads)


def train_step(a, model, batch, dev, base_dtype, scaler):
    feats, dec, lab = (x.to(dev) for x in batch)
    feats = feats.to(base_dtype)
    with autocast(a, dev):
        logits = model(input_features=feats, decoder_input_ids=dec, use_cache=False).logits
    loss = torch.nn.functional.cross_entropy(logits.float().reshape(-1, logits.shape[-1]), lab.reshape(-1),
                                             ignore_index=-100)
    (loss * scaler.scale).backward()
    return loss


def lr_at(a, step, frac):
    if step < a.warmup:
        return a.lr * (step + 1) / a.warmup
    p = min(1.0, max(0.0, frac))
    return a.lr * (a.min_lr_frac + (1 - a.min_lr_frac) * 0.5 * (1 + math.cos(math.pi * p)))


# ---------------------------------------------------------------- dev evaluation

def evaluate(a, model, processor, rows, dev, base_dtype):
    model.eval()
    out = []
    for lang in ("en", "hi"):
        group = [r for r in rows if r["lang"] == lang]
        for i in range(0, len(group), 32):
            b = group[i: i + 32]
            feats = common.features(processor, [common.load_wav(r["wav_path"]) for r in b], dev, base_dtype)
            with autocast(a, dev):
                texts, _ = common.greedy_batch(model, processor, feats, lang, 48)
            out += [(r, t) for r, t in zip(b, texts)]
    model.train()

    def s(f):
        sel = [(r["que_text"], t, r["lang"]) for r, t in out if f(r)]
        return common.score(sel) if sel else {"cer": None, "em": None, "n": 0}
    m = {"all": s(lambda r: True), "seen": s(lambda r: r["prompt_heldout"] == 0),
         "unseen": s(lambda r: r["prompt_heldout"] == 1), "en": s(lambda r: r["lang"] == "en"),
         "hi": s(lambda r: r["lang"] == "hi")}
    return m, out


def dev_subset(a, out):
    """A fixed dev subset of correct readings, stratified by language, item and seen/unseen."""
    path = common.KID / f"dev_subset-n{a.dev_n}-s{a.seed}.txt"  # shared by small and base
    rows = common.load_manifest(a.manifest, splits="dev", correct=1)
    assert all(r["split"] == "dev" for r in rows)
    if path.exists():
        keep = set(path.read_text().split())
        chosen = [r for r in rows if r["clip_id"] in keep]
        if chosen:
            return chosen
    chosen = common.stratified_sample(rows, ["lang", "item", "prompt_heldout"], a.dev_n, seed=a.seed)
    path.write_text("\n".join(r["clip_id"] for r in chosen) + "\n")
    return chosen


# ---------------------------------------------------------------- checkpoints

def save(model, opt, state, folder: Path):
    tmp = folder.with_name(folder.name + ".new")
    shutil.rmtree(tmp, ignore_errors=True)
    model.save_pretrained(str(tmp))  # the adapter only
    if opt is not None:
        torch.save(opt.state_dict(), tmp / "optim.pt")
    (tmp / "state.json").write_text(json.dumps(state, indent=1))
    old = folder.with_name(folder.name + ".old")
    shutil.rmtree(old, ignore_errors=True)
    if folder.exists():
        folder.rename(old)
    tmp.rename(folder)
    shutil.rmtree(old, ignore_errors=True)


def resume_folder(out: Path):
    for name in ("last", "last.old", "last.new"):
        f = out / name
        if (f / "state.json").exists() and (f / "adapter_model.safetensors").exists():
            return f
    return None


def load_into(model, opt, folder: Path):
    from peft import set_peft_model_state_dict
    from safetensors.torch import load_file
    set_peft_model_state_dict(model, load_file(str(folder / "adapter_model.safetensors")))
    if opt is not None and (folder / "optim.pt").exists():
        opt.load_state_dict(torch.load(folder / "optim.pt", map_location="cpu"))
    return json.loads((folder / "state.json").read_text())


class CsvLog:
    def __init__(self, path: Path):
        new = not path.exists()
        self.f = open(path, "a", newline="")
        self.w = csv.DictWriter(self.f, fieldnames=CSV_COLS)
        if new:
            self.w.writeheader()

    def row(self, **k):
        self.w.writerow({"time": time.strftime("%Y-%m-%d %H:%M:%S"), **k})
        self.f.flush()


# ---------------------------------------------------------------- main

def main():
    a = parse()
    torch.manual_seed(a.seed)
    random.seed(a.seed)
    common.check_disk()
    out = Path(a.out) if a.out else common.KID / a.model
    out.mkdir(parents=True, exist_ok=True)
    dev = common.device()

    splits = {"asr", "extra"} if a.use_extra else {"asr"}
    rows = common.load_manifest(a.manifest, splits=splits, correct=1, heldout=0)
    common.assert_trainable(rows)
    missing = [r for r in rows if not os.path.exists(r["wav_path"])]
    if missing:  # e.g. the extra pool's WAVs were deleted for disk (30 Nov)
        common.log(f"skipping {len(missing)} training rows whose WAV is missing")
        rows = [r for r in rows if os.path.exists(r["wav_path"])]
    assert rows, "no training clips"
    if not a.timing:
        dev_rows = dev_subset(a, out)
        overlap = {r["child"] for r in rows} & {r["child"] for r in dev_rows}
        assert not overlap, f"dev children also in training: {sorted(overlap)[:3]}"

    model, processor, base_dtype, n_train, n_all = build(a, dev)
    params = [p_ for p_ in model.parameters() if p_.requires_grad]
    opt = torch.optim.AdamW(params, lr=a.lr, weight_decay=a.weight_decay)
    scaler = Scaler(a.precision in {"half", "amp16"})
    ds = Clips(rows, processor, a.max_label)
    steps_per_epoch = math.ceil(len(ds) / a.batch)
    common.log(f"train {a.model} {a.precision} on {dev}: {len(ds)} clips ({', '.join(sorted(splits))}), "
               f"{steps_per_epoch} steps/epoch at batch {a.batch}; LoRA r{a.rank} a{a.alpha} on {TARGETS}: "
               f"{n_train / 1e6:.2f}M of {n_all / 1e6:.1f}M params; norm {common.NORM_SOURCE}")

    if a.timing:
        timing(a, model, ds, dev, base_dtype, scaler, opt, params, steps_per_epoch, n_train)
        return

    state = {"step": 0, "epoch": 0, "pos": 0, "best_cer": None, "bad_evals": 0, "start_wall": time.time(),
             "scale": scaler.scale, "evals": [], "model": a.model, "precision": a.precision, "batch": a.batch,
             "lr": a.lr, "rank": a.rank, "alpha": a.alpha, "targets": TARGETS, "train_clips": len(ds),
             "splits": sorted(splits), "dev_subset": len(dev_rows)}
    rf = resume_folder(out)
    if rf:
        state = load_into(model, opt, rf)
        scaler.scale = state.get("scale", scaler.scale)
        common.log(f"resumed from {rf} at step {state['step']} (epoch {state['epoch']}, pos {state['pos']})")
    log = CsvLog(out.parent / f"{out.name}-train.csv")
    log.row(step=state["step"], epoch=state["epoch"], note=f"start {a.precision} batch {a.batch} lr {a.lr} "
            f"r{a.rank} a{a.alpha} clips {len(ds)} dev {len(dev_rows)}")
    end = common.deadline(a.stop_at)
    total_steps = int(a.epochs * steps_per_epoch)
    eval_s = state.get("last_eval_s", 120.0)
    t_save = t_eval = time.time()
    if state["step"] == 0 and not state["evals"]:
        do_eval(a, model, processor, dev_rows, dev, base_dtype, state, log, out, note="step 0 (base)")
        eval_s = state["last_eval_s"]

    def frac():
        f = state["step"] / max(1, total_steps)
        if end:
            span = end.timestamp() - state["start_wall"]
            f = max(f, (time.time() - state["start_wall"]) / max(1.0, span))
        return f

    stop_reason, losses, t_last = None, [], time.time()
    while stop_reason is None:
        sampler = Resumable(len(ds), a.seed, state["epoch"], state["pos"])
        loader = DataLoader(ds, batch_size=a.batch, sampler=sampler, collate_fn=Collate(ds.pad),
                            num_workers=a.workers, prefetch_factor=4 if a.workers else None,
                            persistent_workers=False, multiprocessing_context="spawn" if a.workers else None)
        for batch in loader:
            lr = lr_at(a, state["step"], frac())
            for g in opt.param_groups:
                g["lr"] = lr
            loss = train_step(a, model, batch, dev, base_dtype, scaler)
            ok = scaler.step(params, opt)
            state["step"] += 1
            state["pos"] += len(batch[0])
            lv = float(loss.detach())
            if ok and math.isfinite(lv):
                losses.append(lv)
            if state["step"] % 10 == 0:
                common.sync(dev)
                sps = (time.time() - t_last) / 10
                t_last = time.time()
                log.row(step=state["step"], epoch=state["epoch"], clips_seen=state["step"] * a.batch,
                        loss=round(sum(losses) / max(1, len(losses)), 4) if losses else "", lr=f"{lr:.2e}",
                        sec_per_step=round(sps, 3), scale=scaler.scale)
                common.log(f"step {state['step']} ep {state['epoch']} loss {sum(losses) / max(1, len(losses)):.4f} "
                           f"lr {lr:.2e} {sps:.2f} s/step scale {scaler.scale:g}")
                losses = []
            now = time.time()
            state["scale"] = scaler.scale
            if end and now + eval_s + 60 >= end.timestamp():
                stop_reason = f"deadline {a.stop_at}"
                break
            if state["step"] >= total_steps:
                stop_reason = f"{a.epochs} epochs"
                break
            if now - t_eval >= a.eval_minutes * 60:
                save(model, opt, state, out / "last")
                do_eval(a, model, processor, dev_rows, dev, base_dtype, state, log, out)
                eval_s, t_eval = state["last_eval_s"], time.time()
                t_save = time.time()
                if state["bad_evals"] >= a.patience:
                    stop_reason = f"early stop: {a.patience} evals without a gain"
                    break
            if now - t_save >= a.save_minutes * 60:
                save(model, opt, state, out / "last")
                t_save = time.time()
        else:
            state["epoch"] += 1
            state["pos"] = 0
    save(model, opt, state, out / "last")
    if not stop_reason.startswith("early stop"):
        do_eval(a, model, processor, dev_rows, dev, base_dtype, state, log, out, note="final")
        save(model, opt, state, out / "last")
    log.row(step=state["step"], epoch=state["epoch"], note=f"stop: {stop_reason}; best dev CER {state['best_cer']}")
    common.log(f"stop: {stop_reason}; best dev CER {state['best_cer']} -> {out / 'best'}")


def do_eval(a, model, processor, dev_rows, dev, base_dtype, state, log, out, note=""):
    t0 = time.time()
    m, _ = evaluate(a, model, processor, dev_rows, dev, base_dtype)
    secs = time.time() - t0
    cer = m["all"]["cer"]
    improved = False
    if state["step"] == 0:
        state["base_cer"] = cer  # the untouched model, for reference; `best` is always fine-tuned
    elif cer is not None:
        improved = state["best_cer"] is None or cer < state["best_cer"] - a.min_delta
        if state["best_cer"] is None or cer < state["best_cer"]:
            state["best_cer"], state["best_step"] = cer, state["step"]
            save(model, None, {**state, "metrics": m}, out / "best")
        state["bad_evals"] = 0 if improved else state["bad_evals"] + 1
    state["last_eval_s"] = secs
    state["evals"].append({"step": state["step"], "metrics": m, "secs": round(secs, 1)})
    log.row(step=state["step"], epoch=state["epoch"], dev_cer=cer, dev_em=m["all"]["em"],
            dev_cer_seen=m["seen"]["cer"], dev_cer_unseen=m["unseen"]["cer"], dev_cer_en=m["en"]["cer"],
            dev_cer_hi=m["hi"]["cer"], dev_n=m["all"]["n"], eval_s=round(secs, 1),
            note=(note + (" best" if improved else "")).strip())
    common.log(f"eval step {state['step']}: dev CER {cer} (seen {m['seen']['cer']}, unseen {m['unseen']['cer']}, "
               f"en {m['en']['cer']}, hi {m['hi']['cer']}), EM {m['all']['em']}, {secs:.0f} s {note}")


def timing(a, model, ds, dev, base_dtype, scaler, opt, params, steps_per_epoch, n_train):
    """C1: time N training steps after 3 warm-up steps; report s/step and projected epochs."""
    n = a.timing + 3
    sampler = Resumable(len(ds), a.seed, 0, 0)
    order = (list(sampler) * (1 + (n * a.batch) // max(1, len(ds))))[: n * a.batch]
    loader = DataLoader(ds, batch_size=a.batch, sampler=order, collate_fn=Collate(ds.pad), num_workers=a.workers,
                        prefetch_factor=4 if a.workers else None,
                        multiprocessing_context="spawn" if a.workers else None)
    losses, t0, nan = [], None, False
    peak = 0
    for i, batch in enumerate(loader):
        if i == 3:
            common.sync(dev)
            t0 = time.time()
        loss = train_step(a, model, batch, dev, base_dtype, scaler)
        scaler.step(params, opt)
        lv = float(loss.detach())
        nan |= not math.isfinite(lv)
        losses.append(lv)
        if dev.type == "mps":
            peak = max(peak, torch.mps.driver_allocated_memory())
        if t0 and (i - 2) % 5 == 0:
            common.sync(dev)
            common.log(f"timing step {i - 2}/{a.timing}: {(time.time() - t0) / (i - 2):.2f} s/step, "
                       f"loss {lv:.3f}, scale {scaler.scale:g}, mps {peak / 1e9:.1f} GB")
    common.sync(dev)
    sps = (time.time() - t0) / a.timing
    w0, w1 = a.window.split("-")
    t_a, t_b = (dt.datetime.strptime(x, "%H:%M") for x in (w0, w1))
    window_s = (t_b - t_a).total_seconds() % 86400
    eval_overhead = 0.06  # ~6 dev evals of ~70 s in the window
    epochs = window_s * (1 - eval_overhead) / sps / steps_per_epoch
    res = {"at": time.strftime("%Y-%m-%d %H:%M"), "model": a.model, "precision": a.precision, "batch": a.batch,
           "steps": a.timing, "sec_per_step": round(sps, 3), "clips_per_sec": round(a.batch / sps, 2),
           "train_clips": len(ds), "steps_per_epoch": steps_per_epoch, "window": a.window,
           "projected_epochs": round(epochs, 2), "loss_first": round(losses[0], 3), "loss_last": round(losses[-1], 3),
           "nan": nan, "skipped_scale": scaler.scale, "lora_params": n_train, "peak_gb": round(peak / 1e9, 2),
           "extra": bool(a.use_extra)}
    common.KID.mkdir(parents=True, exist_ok=True)
    with open(common.KID / "timing.jsonl", "a") as f:
        f.write(json.dumps(res) + "\n")
    print(json.dumps(res))


if __name__ == "__main__":
    main()
