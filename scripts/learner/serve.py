# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["torch==2.14.1", "transformers==5.18.0", "peft==0.22.0", "soundfile==0.14.0", "numpy==2.5.5"]
# ///
"""Learner Mode on this Mac: the on-device twin of POST /api/learner (TN-03 5.1; docs/CONTRACTS.md, "Learner Mode").

  uv run scripts/learner/serve.py                       # http://127.0.0.1:8765, the Kid Learner Model on MPS
  uv run scripts/learner/serve.py --device cpu          # on the CPU (while the GPU trains)
  uv run scripts/learner/serve.py --fake                # no model, no torch: the contract only (tests, the page)

  GET  /health  -> {ok, model, engine: "on-device", judge}
  POST /check   multipart audio (WAV or WebM; never stored), flowText, targets? (JSON array), item?, lang?, child?
                -> LearnerResult {verbatim, intended, checks, dictionary, engine: "on-device", guard: {flags}, ms} + judge

The model: whisper (base or small, --model) plus the Kid ASR LoRA adapter ($DATA/models/kid/<model>/best), loaded and
decoded exactly as lane L1a's asr_hf.py does (common.load_asr, greedy_batch, ll_features: one module, so the service and
the bench cannot drift). The judge: $DATA/models/kid/judge.json, scored through lane L1b's bench_features.py (judge_features, judge_score,
judge_verdict: the copy judge.py trains with) when both exist; until then a stand-in rule (the word heard, or a near
sound, or a target nearly as likely as the decode), and `judge` says so. Kid Guard (guard.py) screens Flow's text and the decode. The default targets are today's bridge
words from the seed planner (content/seed.json) found in Flow's text. Children's audio stays on this Mac and in memory.
Every response carries Access-Control-Allow-Origin: * and Access-Control-Allow-Private-Network: true.
"""
from __future__ import annotations

import argparse
import importlib.util
import io
import json
import math
import os
import re
import subprocess
import sys
import time
import wave
from email.parser import BytesParser
from email.policy import default as email_default
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
DATA = Path(os.environ.get("LEARNER_DATA", str(Path.home() / "code" / "tutor-nani-bharat-data")))


def _load(name: str, env: str):
    p = HERE / f"{name}.py"
    if not p.exists():
        p = Path(os.environ.get(env, ""))
    if not p.is_file():
        sys.exit(f"{name}.py not found beside serve.py (or set {env})")
    spec = importlib.util.spec_from_file_location(name, p)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


N = _load("normalize", "LEARNER_NORMALIZE")
G = _load("guard", "LEARNER_GUARD")

ITEMS = ["CL", "SL", "W", "S", "L", "WD"]
RULE_T = {"wrong": 0.35, "correct": 0.75}
CER_EVIDENCE = 0.34

# ---------------------------------------------------------------- audio (16 kHz mono float32), trim

def decode_audio(data: bytes) -> tuple[list[float] | None, str]:
    """(samples at 16 kHz mono in -1..1, how). WAV through `wave`, anything else through ffmpeg."""
    import numpy as np
    if data[:4] == b"RIFF":
        try:
            with wave.open(io.BytesIO(data)) as w:
                if w.getsampwidth() == 2:
                    ch, rate = w.getnchannels(), w.getframerate()
                    x = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float32) / 32768
                    if ch > 1:
                        x = x.reshape(-1, ch).mean(axis=1)
                    if rate != 16000:
                        n = int(round(len(x) * 16000 / rate))
                        x = np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)
                    return x, "wav"
        except wave.Error:
            pass
    p = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-f", "s16le", "-ac", "1", "-ar", "16000", "pipe:1"],
                       input=data, capture_output=True)
    if p.returncode != 0 or not p.stdout:
        return None, "undecodable"
    return np.frombuffer(p.stdout, dtype="<i2").astype(np.float32) / 32768, "ffmpeg"


def trim(x):
    """apps/web/lib/learner/trim.ts in numpy: 20 ms frames, threshold max(3 x the 10th percentile, 10% of the peak,
    200/32768); 100 ms pads; pauses over 0.5 s cut to 0.25 s. Returns (trimmed, audioSec, speechSec)."""
    import numpy as np
    f = 320
    n = len(x) // f
    audio = len(x) / 16000
    if n < 3:
        return x, audio, audio
    rms = np.sqrt((x[: n * f].reshape(n, f) ** 2).mean(axis=1))
    s = np.sort(rms)
    thr = max(s[int(n * 0.1)] * 3, s[-1] * 0.1, 200 / 32768)
    sp = rms > thr
    speech = float(sp.sum()) * 0.02
    if not sp.any():
        return x, audio, 0.0
    first, last = int(np.argmax(sp)), int(n - 1 - np.argmax(sp[::-1]))
    keep, run = [], []
    for i in range(max(0, first - 5), min(n - 1, last + 5) + 1):
        if sp[i] or i < first or i > last:
            keep += run if len(run) <= 25 else run[:12]
            run = []
            keep.append(i)
        else:
            run.append(i)
    return np.concatenate([x[i * f:(i + 1) * f] for i in keep]), audio, speech


# ---------------------------------------------------------------- targets, heard, snap, hint (check.ts, in Python)

def strip_tags(s: str) -> str:
    return " ".join(re.sub(r"\[[^\]]*\]|\([^)]*\)", " ", s or "").split())


def sound_key(s: str) -> str:
    """features.ts soundKey: one letter-to-sound rule."""
    sc = N.script_of(s)
    t = N.norm_text(s, "en") if sc in ("roman", "empty") else N.to_roman(s)
    t = re.sub(r"[^a-z ]", "", t)
    for rx, to in [(r"\bkn", "n"), (r"\bwr", "r"), (r"ph", "f"), (r"gh", "g"), (r"ck", "k"), (r"ch", "C"), (r"sh", "S"),
                   (r"th", "t"), (r"([kgjtdpb])h", r"\1"), (r"c(?=[eiy])", "s"), (r"c", "k"), (r"q", "k"), (r"x", "ks"),
                   (r"w", "v"), (r"z", "j"), (r"(oo|ou|uu)", "u"), (r"(ee|ea|ie|ii)", "i"), (r"aa", "a"), (r"y\b", "i"),
                   (r"([^aeiou ])e\b", r"\1"), (r"(.)\1+", r"\1")]:
        t = re.sub(rx, to, t)
    return t.replace(" ", "")


def roman_words(text: str) -> list[str]:
    t = strip_tags(text)
    return N.norm_text(t if N.script_of(t) in ("roman", "empty") else N.to_roman(t), "en").split()


def bridge_pairs() -> list[tuple[str, list[str]]]:
    try:
        seed = json.loads((REPO / "content" / "seed.json").read_text(encoding="utf-8"))
        md = next(f["content"] for f in seed["files"] if f["name"] == "planner")
    except Exception:
        return []
    m = re.search(r"(?mi)^-?\s*bridge words\s*:(.*)$", md.split("## Today", 1)[-1])
    out = []
    for item in (m.group(1).split(",") if m else []):
        mm = re.match(r"^([^()]*?)\s*(?:\(([^)]*)\))?$", item.strip())
        if mm and mm.group(1).strip():
            out.append((mm.group(1).strip(), [h.strip() for h in (mm.group(2) or "").split("/") if h.strip()]))
    return out


PAIRS = bridge_pairs()


def default_targets(flow: str) -> list[str]:
    ws = roman_words(flow)
    same = lambda a, b: a == b or N.roman_key(a) == N.roman_key(b) or (sound_key(a) and sound_key(a) == sound_key(b))
    out = [en for en, hi in PAIRS if any(same(w, N.norm_text(f, "en")) for w in ws for f in [en, *hi] if N.norm_text(f, "en"))]
    if out:
        return list(dict.fromkeys(out))[:5]
    raw = N.norm_text(strip_tags(flow), "en").split()
    return [re.sub(r"[.!?,]+$", "", strip_tags(flow)).strip()] if len(raw) == 1 else []


def item_of(target: str, lang: str) -> str:
    n = N.norm_text(target, lang).split()
    hi = lang == "hi" or N.script_of(target) == "devanagari"
    if len(n) == 1 and len(n[0]) <= (2 if hi else 1):
        return "L" if hi else "CL"
    return ("WD" if hi else "W") if len(n) <= 1 else ("WD" if hi else "S")


def names_exactly(text: str, target: str, item: str, lang: str) -> bool:
    t = strip_tags(text)
    if not t:
        return False
    if N.match(t, target, item, lang):
        return True
    if item in ("CL", "SL"):
        return any(N.letter_of(w) == N.letter_of(target) for w in t.split())
    tw = N.norm_text(target, lang)
    return tw in N.norm_text(t, lang) if " " in tw else tw in N.norm_text(t, lang).split()


def heard_for(verbatim: str, target: str, item: str, lang: str) -> str:
    v = strip_tags(verbatim)
    if item == "S" or not v:
        return v
    ws = v.split()
    if item in ("CL", "SL"):
        return next((w for w in ws if N.letter_of(w) == N.letter_of(target)), v)
    t = sound_key(target)
    best = min(ws, key=lambda w: N._lev(sound_key(w), t) - (1 if N.norm_text(w, lang) == N.norm_text(target, lang) else 0))
    return re.sub(r"[.!?,;:]+$", "", best)


def hint_for(target: str, heard: str, verdict: str) -> str:
    T = target.strip()
    if verdict == "correct":
        return f"shabaash: {T}"
    t, h = T.lower(), N.norm_text(heard, "en")
    for v in ("oo", "ee", "aa", "ai", "ou", "ow", "ay"):
        at = t.find(v)
        if at >= 0 and v not in h:
            return f"{v} lamba: {T[:at]}{T[at:at + 2]}{T[at + 1]}{T[at + 2:]}"
    h0 = re.sub(r"[^a-z]", "", h)[:1]
    if h0 and t[:1].isalpha() and t[:1].isascii() and h0 != t[0]:
        return f"pehla sound {T[0].upper()}: {T}"
    return f"mere saath bolo: {T}"


# ---------------------------------------------------------------- the judge

def load_bench():
    """Lane L1b's bench_features.py: the one copy of the on-device judge's features and scoring (judge.py trains with
    it). Beside this file, or in the folder LEARNER_BENCH names."""
    for folder in (HERE, Path(os.environ.get("LEARNER_BENCH", "/nonexistent"))):
        if (folder / "bench_features.py").is_file():
            try:
                sys.path.insert(0, str(folder))
                import bench_features  # noqa: E402
                return bench_features
            except Exception as e:  # a broken import must not stop the service
                sys.stderr.write(f"[serve] bench_features.py did not load: {type(e).__name__}: {e}\n")
                return None
    return None


BF = None


def load_judge(path: str | None = None):
    global BF
    p = Path(path) if path else DATA / "models" / "kid" / "judge.json"
    if not p.exists():
        return None, "rule (judge.json not written yet: the log-likelihood rule stands in)"
    BF = load_bench()
    if BF is None:
        return None, "rule (judge.json found, but bench_features.py is not beside serve.py)"
    try:
        j = BF.load_judge(p)
        if j.get("features") and j.get("thresholds") and (j.get("weights") or j.get("trees")):
            return j, f"kid-model judge ({p.name}, {j.get('classifier', 'logreg')})"
    except Exception as e:
        return None, f"rule (judge.json unreadable: {type(e).__name__})"
    return None, "rule (judge.json has no weights yet)"


def feature_dict(decode: str, target: str, item: str, lang: str, dur: float, ll: dict) -> dict:
    c = min(2.0, N.cer(decode, target, lang))
    d = dict(ll)
    d.update({"cer": c, "exact": 1.0 if N.match(decode, target, item, lang) else 0.0, "duration": dur,
              "found_word": 1.0 if names_exactly(decode, target, item, lang) else 0.0,
              "log_dur": math.log(dur) if dur > 0 else 0.0, "lang_hi": 1.0 if lang == "hi" else 0.0,
              "phon_dist": min(2.0, N._lev(sound_key(decode), sound_key(target)) / max(1, len(sound_key(target))))})
    for it in ITEMS:
        d[f"item_{it}"] = 1.0 if item == it else 0.0
    return d


def judge_one(J, fd: dict, kid: tuple | None = None) -> tuple[str, float, str]:
    """The trained on-device judge through bench_features (its features, score and verdict, as judge.py trained it),
    else the stand-in rule. `kid` = (decode, target, item, lang, duration, ll) for bench_features.judge_features."""
    if J is not None and BF is not None and kid is not None:
        f = BF.judge_features(*kid)
        sc = BF.judge_score(J, f)
        return BF.judge_verdict(J, sc), round(sc, 3), "trained"
    evidence = bool(fd["exact"] or fd["found_word"] or fd["cer"] <= CER_EVIDENCE)
    # the stand-in (judge.ts ruleScore, plus the likelihood): the word heard -> correct; a near sound, or a target
    # nearly as likely as the model's own decode -> close; else wrong
    if fd["exact"] or fd["found_word"]:
        s = 0.9
    else:
        s = 0.7 * (1 - min(1.0, (fd["cer"] + fd["phon_dist"]) / 2))
        if fd.get("ll_diff_mean", -9) > -0.3:
            s = max(s, 0.5)
    t, how = RULE_T, "rule"
    v ="wrong" if s < t["wrong"] else "correct" if s >= t["correct"] and evidence else "close"
    if v != "correct" and s >= t["correct"]:
        s = t["correct"] - 0.001
    return v, round(s, 3), how


# ---------------------------------------------------------------- the model

class Model:
    def __init__(self, a):
        self.fake = a.fake
        self.name = "fake (no model)" if a.fake else f"whisper-{a.model}" + (" + Kid ASR LoRA" if a.adapter else " (no adapter)")
        if a.fake:
            return
        C = _load("common", "LEARNER_COMMON")
        import torch
        self.C, self.torch = C, torch
        dev = torch.device(a.device) if a.device else C.device()
        self.dtype = "fp32" if dev.type == "cpu" else "fp16"
        self.m, self.proc, self.dev = C.load_asr(a.model, a.adapter, self.dtype, dev=dev)

    def run(self, x, lang: str, targets: list[str], flow: str) -> tuple[str, list[dict]]:
        if self.fake:  # the contract only: hears what Flow wrote, a fixed likelihood gap
            return flow, [{"ll_diff_mean": 0.0 if N.match(flow, t, item_of(t, lang), lang) else -0.6} for t in targets]
        C = self.C
        feats = C.features(self.proc, [x], self.dev, self.dtype)
        texts, ids = C.greedy_batch(self.m, self.proc, feats, lang)
        ll = C.ll_features(self.m, self.proc, feats.repeat(len(targets), 1, 1), lang, targets, ids * len(targets)) if targets else []
        return texts[0], ll


# ---------------------------------------------------------------- HTTP

def parse_multipart(ctype: str, body: bytes) -> dict:
    msg = BytesParser(policy=email_default).parsebytes(b"Content-Type: " + ctype.encode() + b"\r\nMIME-Version: 1.0\r\n\r\n" + body)
    out = {}
    for part in msg.iter_parts():
        name = part.get_param("name", header="content-disposition")
        if not name:
            continue
        data = part.get_payload(decode=True) or b""
        out[name] = data if part.get_filename() else data.decode("utf-8", "replace")
    return out


def check(model: Model, J, judge_note: str, form: dict) -> tuple[int, dict]:
    t0 = time.time()
    audio = form.get("audio")
    if not isinstance(audio, (bytes, bytearray)) or len(audio) < 100:
        return 400, {"error": "audio missing"}
    flow = str(form.get("flowText") or "")[:2000]
    lang_in = str(form.get("lang") or "auto").lower()
    item_in = str(form.get("item") or "").upper()
    targets = None
    if form.get("targets"):
        try:
            tj = json.loads(form["targets"])
            targets = [str(t).strip()[:80] for t in (tj if isinstance(tj, list) else [tj]) if str(t).strip()][:5]
        except Exception:
            targets = [str(form["targets"]).strip()[:80]]
    if targets is None:
        targets = default_targets(flow)
    # never echo a crude or personal target (check.ts safeTargets)
    targets = [t for t in targets if not any(f["kind"] in ("crude", "personal") for f in G.guard_text(t, {"who": "child"})["flags"])]
    lang = lang_in if lang_in in ("en", "hi") else ("hi" if any(N.script_of(t) == "devanagari" for t in targets) else "en")
    flow_g = G.guard_text(flow, {"who": "child"})
    x, how = decode_audio(bytes(audio))
    if x is None:
        return 400, {"error": "audio could not be decoded"}
    xt, audio_sec, speech_sec = trim(x)
    decode, ll = model.run(xt, lang, targets, flow)
    dec_g = G.guard_text(decode, {"who": "child", "audioSec": audio_sec, "speechSec": speech_sec})
    silent = any(f["detail"] == "near-silent" for f in dec_g["flags"])
    heard_text = "" if silent else decode
    checks = []
    for i, t in enumerate(targets):
        item = item_in if item_in in ITEMS else item_of(t, lang)
        lli = ll[i] if i < len(ll) else {}
        fd = feature_dict(heard_text, t, item, lang, audio_sec, lli)
        v, s, _ = judge_one(J, fd, (heard_text, t, item, lang, audio_sec, lli))
        heard = G.guard_text(heard_for(heard_text, t, item, lang), {"who": "child"})["text_safe"]
        snap = (names_exactly(flow, t, item, lang) or any(N.roman_key(w) == N.roman_key(t) for w in roman_words(flow))) and not names_exactly(heard_text, t, item, lang)
        checks.append({"target": t, "verdict": v, "score": s, "heard": heard, "snap": bool(snap), "hint": hint_for(t, heard, v)})
    flags = []
    for f in flow_g["flags"] + dec_g["flags"]:
        if f not in flags:
            flags.append(f)
    dictionary = list(dict.fromkeys(c["target"] for c in checks if c["verdict"] != "correct" or c["snap"]))
    return 200, {"verbatim": dec_g["text_safe"], "intended": flow_g["text_safe"], "checks": checks, "dictionary": dictionary,
                 "engine": "on-device", "guard": {"flags": flags}, "ms": round((time.time() - t0) * 1000),
                 "judge": judge_note, "model": model.name, "audio": how}


def make_handler(model: Model, J, judge_note: str):
    class H(BaseHTTPRequestHandler):
        server_version = "KidLearner/1"

        def _send(self, code: int, obj: dict):
            body = json.dumps(obj, ensure_ascii=False).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self._cors()
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _cors(self):
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Private-Network", "true")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "*")

        def do_OPTIONS(self):
            self.send_response(204)
            self._cors()
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_GET(self):
            if self.path.split("?")[0] == "/health":
                return self._send(200, {"ok": True, "model": model.name, "engine": "on-device", "judge": judge_note})
            self._send(404, {"error": "not found"})

        def do_POST(self):
            if self.path.split("?")[0] != "/check":
                return self._send(404, {"error": "not found"})
            n = int(self.headers.get("Content-Length") or 0)
            if n <= 0 or n > 10 << 20:
                return self._send(413 if n > 0 else 400, {"error": "send multipart/form-data up to 10 MB"})
            try:
                form = parse_multipart(self.headers.get("Content-Type", ""), self.rfile.read(n))
                code, obj = check(model, J, judge_note, form)
            except Exception as e:  # never crash the service on one bad request
                code, obj = 500, {"error": f"check failed: {type(e).__name__}"}
            self._send(code, obj)

        def log_message(self, fmt, *args):  # one line per request, no audio, no text
            sys.stderr.write(f"[serve] {self.command} {self.path} {args[1] if len(args) > 1 else ''}\n")

    return H


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--model", default="base", help="base or small (TN-03 C1 picked by the timing)")
    ap.add_argument("--adapter", default=None, help="the Kid ASR LoRA folder (default $DATA/models/kid/<model>/best if it exists)")
    ap.add_argument("--device", default=None, help="mps (default when available) or cpu")
    ap.add_argument("--fake", action="store_true", help="no model and no torch: the HTTP contract only")
    ap.add_argument("--judge", default=None, help="a judge.json (default $DATA/models/kid/judge.json, lane L1b)")
    a = ap.parse_args()
    if not a.fake and a.adapter is None:
        best = DATA / "models" / "kid" / a.model / "best"
        a.adapter = str(best) if best.exists() else None
    J, note = load_judge(a.judge)
    model = Model(a)
    srv = ThreadingHTTPServer((a.host, a.port), make_handler(model, J, note))
    print(f"[serve] {model.name}, judge: {note}; http://{a.host}:{a.port} (GET /health, POST /check)", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
