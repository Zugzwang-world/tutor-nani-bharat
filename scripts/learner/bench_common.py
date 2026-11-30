"""Shared plumbing for the Kid Bench stages (lane L1b, run TN-03): paths, the manifest, the
system runs, the scorer and Kid Guard adapters, detected speech, and safe JSON writing.

Pure Python at import time (numpy only inside speech_seconds), so the on-device service can
import bench_features (which imports this) without extra dependencies.

The scoring of record is lane L0's scripts/learner/normalize.py and the guard is lane L2's
scripts/learner/guard.py. Both are imported, never edited. Until they are merged into this
checkout, `run.py libs` copies them from their branches into out/learner/lib/ (gitignored);
with neither, a minimal fallback scorer is used, every output says so and stays `partial`,
and nothing guard-derived (text examples, guard counts) is written.

Writing into content/ is refused unless the manifest is the real one ($DATA/manifest with
READY): fixture numbers must never reach the page.
"""
from __future__ import annotations

import argparse
import csv
import fnmatch
import hashlib
import importlib.util
import json
import math
import os
import re
import statistics
import subprocess
import sys
import time
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
CONTENT = REPO / "content"
LIB_CACHE = REPO / "out" / "learner" / "lib"
DATA = Path(os.environ.get("LEARNER_DATA") or str(Path.home() / "code" / "tutor-nani-bharat-data"))
REAL_MANIFEST = DATA / "manifest" / "clips.csv"
CREDIT = "Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0."
COMMAND = "uv run scripts/learner/run.py all"

ITEMS = ("CL", "SL", "W", "S", "L", "WD")
LETTER_ITEMS = {"CL", "SL", "L"}
GROUPS = {  # ItemGroup -> item types, per language (content-types.ts)
    "en": {"CL": {"CL"}, "SL": {"SL"}, "W": {"W"}, "S": {"S"}, "letters": {"CL", "SL"}, "words": {"W"},
           "sentences": {"S"}, "all": {"CL", "SL", "W", "S"}},
    "hi": {"L": {"L"}, "WD": {"WD"}, "letters": {"L"}, "words": {"WD"}, "all": {"L", "WD"}},
}
MAIN_CLASSES = {1, 2, 3}


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, file=sys.stderr, flush=True)


# ------------------------------------------------------------------ arguments and paths

def add_common_args(p: argparse.ArgumentParser):
    p.add_argument("--manifest", default=str(REAL_MANIFEST), help="clips.csv (default: the real one)")
    p.add_argument("--runs", help="system outputs folder (default: <data>/runs next to the manifest)")
    p.add_argument("--out", help="where the content JSON goes (default: content/ for the real manifest, "
                                 "else out/learner/fixture/)")
    p.add_argument("--work", help="intermediate files: judge predictions, reports (default <data>/bench)")
    p.add_argument("--models", help="the Kid model folder (default <data>/models/kid)")
    return p


class Paths:
    def __init__(self, a):
        self.manifest = Path(a.manifest).resolve()
        root = self.manifest.parent.parent if self.manifest.parent.name == "manifest" else self.manifest.parent
        self.root = root
        self.real = self.manifest == REAL_MANIFEST.resolve() and (self.manifest.parent / "READY").exists()
        self.runs = Path(a.runs).resolve() if a.runs else root / "runs"
        self.work = Path(a.work).resolve() if a.work else root / "bench"
        self.models = Path(a.models).resolve() if a.models else root / "models" / "kid"
        if a.out:
            self.out = Path(a.out).resolve()
        else:
            self.out = CONTENT if self.real else REPO / "out" / "learner" / "fixture"
        if self.out == CONTENT.resolve() and not self.real:
            sys.exit("refusing to write content/: the manifest is not the real one with READY "
                     f"({self.manifest}). Fixture numbers never go to the page.")
        self.work.mkdir(parents=True, exist_ok=True)
        self.out.mkdir(parents=True, exist_ok=True)

    def content(self, name):
        return self.out / name


def write_json(path: Path, obj, quiet=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, path)
    if not quiet:
        log("wrote", path)


def read_json(path: Path, default=None):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def now_iso():
    return time.strftime("%Y-%m-%dT%H:%M:%S%z")


# ------------------------------------------------------------------ the manifest

def load_manifest(path: Path):
    if not path.exists():
        sys.exit(f"no manifest at {path}")
    rows = []
    with open(path, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            r["class"] = int(float(r["class"])) if r["class"].strip() else 0
            r["is_correct"] = int(r["is_correct"])
            r["prompt_heldout"] = int(r["prompt_heldout"])
            r["duration"] = float(r["duration"])
            r["scribe_subset"] = int(r.get("scribe_subset") or 0)
            r["flow_sample"] = int(r.get("flow_sample") or 0)
            rows.append(r)
    return rows


def pkey(s: str) -> str:
    """A prompt's identity: NFC, trimmed, case-folded (the same rule as heldout_prompts.json)."""
    return unicodedata.normalize("NFC", (s or "").strip()).casefold()


def stable_hash(*parts) -> int:
    return int(hashlib.sha1("|".join(str(p) for p in parts).encode()).hexdigest()[:12], 16)


# ------------------------------------------------------------------ the systems and their runs

# Every planned system. `globs` match run file stems in the runs folder; files starting with
# "lat-" are latency samples of the system the rest of the name matches. Picked from L1a's
# docstrings (hf-small-test, kid-small-test, vaani-small-test, lat-hf-small) and L2's
# scribe.jsonl / scribe-keyterm.jsonl; extra patterns cover likely variants.
SYSTEMS = [
    {"id": "whisper-small-hf", "label": "OpenAI Whisper small (transformers, greedy, no prompt)", "kind": "open",
     "runtime": "transformers on MPS, this Mac", "globs": ["hf-small-*", "hf-small", "whisper-small-hf*", "base-small-*"],
     "planned": True},
    {"id": "whisper-base-hf", "label": "OpenAI Whisper base (transformers, greedy, no prompt)", "kind": "open",
     "runtime": "transformers on MPS, this Mac", "globs": ["hf-base-*", "hf-base", "whisper-base-hf*"], "planned": False},
    {"id": "whisper-small-cpp", "label": "OpenAI Whisper small (whisper.cpp, as shipped)", "kind": "open",
     "runtime": "whisper.cpp with Metal, this Mac", "globs": ["cpp-small-*", "cpp-small", "whisper-small-cpp*"],
     "exclude": ["*prompt*"], "planned": True},
    {"id": "whisper-small-cpp-prompted", "label": "OpenAI Whisper small (whisper.cpp, the item's text as prompt)",
     "kind": "open", "runtime": "whisper.cpp with Metal, this Mac",
     "globs": ["cpp-small-prompt*", "cpp-prompt*", "cpp-small-*prompt*", "whisper-small-cpp-prompt*"], "planned": True,
     "note": "What a naive app does: biasing raises accuracy and the snap rate together."},
    {"id": "whisper-turbo-cpp", "label": "OpenAI Whisper large-v3-turbo q5_0 (whisper.cpp)", "kind": "open",
     "runtime": "whisper.cpp with Metal, this Mac", "globs": ["cpp-turbo*", "cpp-large*"], "planned": False},
    {"id": "vaani-small", "label": "Vaani Hindi Whisper small (ARTPARK-IISc)", "kind": "open",
     "runtime": "transformers on MPS, this Mac", "globs": ["vaani-small*", "vaani-*", "vaani"], "planned": True,
     "langs": ["hi"]},
    {"id": "scribe", "label": "ElevenLabs Scribe v3 (no keyterms)", "kind": "cloud", "runtime": "ElevenLabs API",
     "globs": ["scribe", "scribe-test", "scribe-v3"], "planned": True, "subset": "scribe_subset"},
    {"id": "scribe-keyterm", "label": "ElevenLabs Scribe v3 (the item's text as keyterm)", "kind": "cloud",
     "runtime": "ElevenLabs API", "globs": ["scribe-keyterm*", "scribe-keyterms*"], "planned": True,
     "subset": "scribe_subset", "note": "The dictation shape: the expected word is given as context."},
    {"id": "kid-asr", "label": "Kid ASR head (ours: Whisper small + LoRA)", "kind": "ours",
     "runtime": "transformers on MPS, this Mac", "globs": ["kid-small-*", "kid-small", "kid-asr*", "kid-base-*", "kid-base"],
     "planned": True},
    {"id": "wispr-flow", "label": "Wispr Flow (indicative, n = 50, played through speakers, Hinglish)",
     "kind": "dictation", "runtime": "Wispr Flow app on this Mac, loopback", "globs": ["wispr-flow*", "flow-sample*", "flow"],
     "planned": True, "indicative": True, "subset": "flow_sample"},
]
SYS = {s["id"]: s for s in SYSTEMS}
DICTATION = ["whisper-small-hf", "whisper-small-cpp", "whisper-small-cpp-prompted", "whisper-turbo-cpp", "vaani-small",
             "scribe", "scribe-keyterm", "wispr-flow", "kid-asr"]


def _system_of(stem: str):
    for s in SYSTEMS:
        if any(fnmatch.fnmatch(stem, x) for x in s.get("exclude", [])):
            continue
        if any(fnmatch.fnmatch(stem, g) for g in s["globs"]):
            return s["id"]
    return None


def read_jsonl(path: Path):
    out = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                out.append(json.loads(line))
            except ValueError:
                continue  # a half-written last line
    return out


def discover_runs(runs_dir: Path):
    """{system_id: {"files": [...], "rows": {clip_id: row}, "latency": [row, ...], "base": "small"|"base"}}"""
    found = {}
    if not runs_dir.exists():
        return found
    for p in sorted(runs_dir.glob("*.jsonl")):
        stem = p.stem
        is_lat = stem.startswith("lat-")
        sid = _system_of(stem[4:] if is_lat else stem)
        if not sid:
            continue
        d = found.setdefault(sid, {"files": [], "rows": {}, "latency": [], "base": None})
        d["files"].append(p.name)
        if sid == "kid-asr":
            d["base"] = "base" if "base" in stem else (d["base"] or "small")
        for r in read_jsonl(p):
            cid = r.get("clip_id")
            if not cid or not isinstance(r.get("text", ""), str):
                continue
            if is_lat or r.get("latency"):
                d["latency"].append(r)
                d["rows"].setdefault(cid, r)  # a timed clip is still a transcript; batch rows win
            else:
                d["rows"][cid] = r
    if "kid-asr" in found and found["kid-asr"]["base"] == "base":
        SYS["kid-asr"]["label"] = "Kid ASR head (ours: Whisper base + LoRA)"
    return found


def kid_baseline_id(runs) -> str:
    """H1's fair baseline: base Whisper of the same size, same runtime and decoding as the Kid ASR head."""
    return "whisper-base-hf" if runs.get("kid-asr", {}).get("base") == "base" else "whisper-small-hf"


# ------------------------------------------------------------------ loading the other lanes' modules

# Where each module lives until it is merged: (module, branch). `run.py libs` extracts each
# branch's scripts/learner, apps/web/lib/learner and content folders into out/learner/lib/<tree>/,
# so a module finds its own data files at the same relative paths as in the repo.
LIB_BRANCHES = {"normalize": "lane/data", "guard": "lane/learner-api"}


def fetch_libs(fetch=True):
    """Copy the other lanes' modules from their pushed branches (read only, never into the repo)."""
    out = {}
    if fetch:
        subprocess.run(["git", "-C", str(REPO), "fetch", "-q", "origin"], check=False)
    for name, branch in LIB_BRANCHES.items():
        if (HERE / f"{name}.py").exists():
            out[name] = "merged: scripts/learner/%s.py" % name
            continue
        ref = f"origin/{branch}"
        sha = subprocess.run(["git", "-C", str(REPO), "rev-parse", "--short", ref], capture_output=True, text=True)
        if sha.returncode:
            out[name] = f"absent ({ref} not found)"
            continue
        has = subprocess.run(["git", "-C", str(REPO), "cat-file", "-e", f"{ref}:scripts/learner/{name}.py"], capture_output=True)
        if has.returncode:
            out[name] = f"absent (not on {ref} {sha.stdout.strip()})"
            stale = LIB_CACHE / branch.split("/")[-1] / "scripts" / "learner" / f"{name}.py"
            if stale.exists():
                stale.unlink()  # never score with a copy its branch no longer has
            continue
        tree = LIB_CACHE / branch.split("/")[-1]
        import shutil
        shutil.rmtree(tree, ignore_errors=True)
        tree.mkdir(parents=True, exist_ok=True)
        paths = [p for p in ("scripts/learner", "apps/web/lib/learner", "content")
                 if not subprocess.run(["git", "-C", str(REPO), "cat-file", "-e", f"{ref}:{p}"], capture_output=True).returncode]
        arch = subprocess.run(["git", "-C", str(REPO), "archive", "--format=tar", ref, *paths], capture_output=True)
        subprocess.run(["tar", "-x", "-C", str(tree)], input=arch.stdout, check=True)
        out[name] = f"{ref} {sha.stdout.strip()}"
    # a module that imports normalize finds it next to itself
    norm = _lib_path("normalize")
    if norm:
        for tree in LIB_CACHE.glob("*/scripts/learner"):
            if not (tree / "normalize.py").exists():
                (tree / "normalize.py").write_bytes(norm.read_bytes())
    write_json(LIB_CACHE / "provenance.json", out, quiet=True)
    return out


def _lib_path(name):
    if (HERE / f"{name}.py").exists():
        return HERE / f"{name}.py"
    branch = LIB_BRANCHES.get(name)
    if branch:
        p = LIB_CACHE / branch.split("/")[-1] / "scripts" / "learner" / f"{name}.py"
        if p.exists():
            return p
    return None


def _load_module(name: str):
    """(module, source) from scripts/learner/<name>.py, else the copy from its branch, else (None, None)."""
    path = _lib_path(name)
    if not path:
        return None, None
    merged = path.parent == HERE
    try:
        if str(path.parent) not in sys.path:
            sys.path.insert(1, str(path.parent))
        spec = importlib.util.spec_from_file_location(name if merged else f"_l1b_{name}", path)
        mod = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = mod
        spec.loader.exec_module(mod)
    except Exception as e:  # a broken module must not stop the bench; fall back and say so
        log(f"could not import {path}: {type(e).__name__}: {e}")
        return None, None
    if merged:
        return mod, f"scripts/learner/{name}.py"
    prov = (read_json(LIB_CACHE / "provenance.json", {}) or {}).get(name, "")
    return mod, f"scripts/learner/{name}.py from {prov or 'a branch copy'} (not merged yet)"


# ------------------------------------------------------------------ the scorer (L0's normalize.py)

_LETTER_NAMES = {
    "a": ["a", "ay", "ae", "ei", "eh", "hey", "ए"], "b": ["b", "bee", "be", "bi", "बी"], "c": ["c", "see", "sea", "si", "सी"],
    "d": ["d", "dee", "di", "डी"], "e": ["e", "ee", "ई"], "f": ["f", "ef", "eff", "एफ"], "g": ["g", "gee", "ji", "जी"],
    "h": ["h", "aitch", "etch", "edge", "एच"], "i": ["i", "eye", "ai", "आई"], "j": ["j", "jay", "jey", "जे"],
    "k": ["k", "kay", "के"], "l": ["l", "el", "ell", "एल"], "m": ["m", "em", "emm", "एम"], "n": ["n", "en", "एन"],
    "o": ["o", "oh", "ओ"], "p": ["p", "pee", "pi", "पी"], "q": ["q", "queue", "cue", "kyu", "क्यू"],
    "r": ["r", "are", "ar", "आर"], "s": ["s", "es", "ess", "एस"], "t": ["t", "tee", "ti", "टी"],
    "u": ["u", "you", "yu", "यू"], "v": ["v", "vee", "वी"], "w": ["w", "double u", "डब्ल्यू"],
    "x": ["x", "ex", "एक्स"], "y": ["y", "why", "wai", "वाई"], "z": ["z", "zed", "zee", "जेड", "ज़ेड"],
}
_NAME_TO_LETTER = {n: k for k, v in _LETTER_NAMES.items() for n in v}
_DEVA = dict(zip("अआइईउऊऋएऐओऔकखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह",
                 ["a", "aa", "i", "ee", "u", "oo", "ri", "e", "ai", "o", "au", "k", "kh", "g", "gh", "n", "ch", "chh",
                  "j", "jh", "n", "t", "th", "d", "dh", "n", "t", "th", "d", "dh", "n", "p", "ph", "b", "bh", "m",
                  "y", "r", "l", "v", "sh", "sh", "s", "h"]))
_MATRA = dict(zip("ािीुूृेैोौं", ["aa", "i", "ee", "u", "oo", "ri", "e", "ai", "o", "au", "n"]))


class _Fallback:
    """Only so the stages run before L0's module exists. Never the scoring of record."""

    @staticmethod
    def norm_text(s, lang="en"):
        s = unicodedata.normalize("NFC", s or "").replace("़", "").replace("ँ", "ं").casefold()
        s = "".join(ch if not unicodedata.category(ch).startswith(("P", "S")) else " " for ch in s)
        return re.sub(r"\s+", " ", s).strip()

    @classmethod
    def letter_of(cls, s):
        t = cls.norm_text(s)
        if t in _NAME_TO_LETTER:
            return _NAME_TO_LETTER[t]
        if len(t) == 1:
            return t
        return None

    @staticmethod
    def to_roman(s):
        out = []
        for ch in unicodedata.normalize("NFC", s or ""):
            if ch in _DEVA:
                out.append(_DEVA[ch] + ("" if ch in "अआइईउऊऋएऐओऔ" else "a"))
            elif ch in _MATRA:
                if out and out[-1].endswith("a") and len(out[-1]) > 1:
                    out[-1] = out[-1][:-1]
                out.append(_MATRA[ch])
            elif ch == "्":
                if out and out[-1].endswith("a"):
                    out[-1] = out[-1][:-1]
            elif ch in "़":
                continue
            else:
                out.append(ch)
        return "".join(out)

    @staticmethod
    def script_of(s):
        deva = sum(1 for ch in s or "" if "ऀ" <= ch <= "ॿ")
        latin = sum(1 for ch in s or "" if ch.isascii() and ch.isalpha())
        if not deva and not latin:
            return "empty"
        if deva and latin:
            return "mixed"
        return "devanagari" if deva else "roman"

    @classmethod
    def match(cls, output, target, item, lang):
        if item in LETTER_ITEMS and lang == "en":
            a, b = cls.letter_of(output), cls.letter_of(target)
            return a is not None and a == b
        return cls.norm_text(output, lang) == cls.norm_text(target, lang)

    @classmethod
    def cer(cls, output, target, lang="en"):
        r = cls.norm_text(target, lang).replace(" ", "")
        h = cls.norm_text(output, lang).replace(" ", "")
        return levenshtein(r, h) / max(1, len(r))


def levenshtein(a, b) -> int:
    if a == b:
        return 0
    if len(a) < len(b):
        a, b = b, a
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


class Scorer:
    """The six normalize functions with L0's signatures; `source` says which module answered."""

    def __init__(self):
        mod, src = _load_module("normalize")
        need = ("norm_text", "letter_of", "to_roman", "script_of", "match", "cer")
        if mod is not None and all(hasattr(mod, n) for n in need):
            self.mod, self.source, self.official = mod, src, True
        else:
            self.mod, self.source, self.official = _Fallback, "fallback (L0's normalize.py not present)", False
        if not self.official:
            log("WARNING scorer:", self.source)

    def norm_text(self, s, lang="en"):
        return self.mod.norm_text(s or "", lang)

    def letter_of(self, s):
        try:
            return self.mod.letter_of(s or "")
        except Exception:
            return None

    def to_roman(self, s):
        return self.mod.to_roman(s or "")

    def script_of(self, s):
        return str(self.mod.script_of(s or "") or "empty").lower()

    def match(self, output, target, item, lang):
        return bool(self.mod.match(output or "", target or "", item, lang))

    def cer(self, output, target, lang="en"):
        v = self.mod.cer(output or "", target or "", lang)
        if isinstance(v, (tuple, list)):  # (edits, length)
            return v[0] / max(1, v[1])
        if isinstance(v, dict):
            return v.get("cer", v.get("edits", 0) / max(1, v.get("n", 1)))
        return float(v)


_SCORER = None


def scorer() -> Scorer:
    global _SCORER
    if _SCORER is None:
        _SCORER = Scorer()
    return _SCORER


# ------------------------------------------------------------------ Kid Guard (L2's guard.py)

class Guard:
    """guard_text(text, who, audio_sec, speech_sec) -> {text_safe, flags}. `available` False means
    L2's module is absent: callers then write nothing guard-derived."""

    def __init__(self):
        mod, src = _load_module("guard")
        self.fn = None
        if mod is not None:
            # the synchronous checks only: `guard` adds a Claude Haiku call, never wanted for a batch
            for name in ("guard_text", "guardText"):
                f = getattr(mod, name, None)
                if callable(f):
                    self.fn = f
                    break
        self.mod, self.source = mod, (src if self.fn else "absent (L2's guard.py not present)")
        self.available = self.fn is not None
        self.path = None
        if mod is not None:
            self.path = Path(mod.__file__)

    def check(self, text, who="child", audio_sec=None, speech_sec=None):
        if not self.available:
            return None
        opts = {k: v for k, v in (("who", who), ("audioSec", audio_sec), ("speechSec", speech_sec)) if v is not None}
        attempts = (  # L2's guard_text(text, opts) first, the contract's shape
            lambda: self.fn(text, opts),
            lambda: self.fn(text, who=who, audio_sec=audio_sec, speech_sec=speech_sec),
            lambda: self.fn(text),
        )
        for go in attempts:
            try:
                res = go()
            except TypeError:
                continue
            except Exception as e:
                log(f"guard error ({type(e).__name__}); treating the text as flagged")
                return {"text_safe": "", "flags": [{"kind": "borderline", "detail": "guard error"}]}
            return _guard_result(res, text)
        return {"text_safe": "", "flags": [{"kind": "borderline", "detail": "guard call failed"}]}

    def evaluate(self, clean_jsonl: Path | None = None, out: Path | None = None, timeout=600):
        """L2's `guard.py --eval [clean.jsonl] --out <out>` -> GuardMetrics (the red-team holdout set and
        false alarms on the clean transcripts). None if it is absent or unreadable."""
        if not self.path or not self.path.exists():
            return None
        cmd = ["uv", "run", "-q", str(self.path), "--eval"] + ([str(clean_jsonl)] if clean_jsonl else [])
        if out:
            cmd += ["--out", str(out)]
        if out and out.exists():
            out.unlink()  # never read an earlier run's numbers
        env = dict(os.environ)
        norm = _lib_path("normalize")
        if norm:
            env.setdefault("LEARNER_NORMALIZE", str(norm))
        try:
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, cwd=str(self.path.parents[2]), env=env)
        except (OSError, subprocess.TimeoutExpired) as e:
            log("guard --eval failed:", type(e).__name__)
            return None
        obj = read_json(out) if out and out.exists() else last_json_object(res.stdout.split("\nwrote ")[0])
        if obj is None:
            log("guard --eval gave nothing readable; exit", res.returncode, (res.stderr or "")[-300:])
            return None
        return guard_metrics_from(obj)


CLEAN_SOURCE = "whisper-small-hf"  # the base model whose prompt-matching transcripts are clean by construction


def clean_set(recs: dict, man_by: dict) -> set:
    """Clip ids (test, classes 1 to 3, read correctly) where the system's text equals the prompt after
    normalising: `recs` is bench's per-clip records ({clip_id: {"match": bool, ...}}) for CLEAN_SOURCE."""
    return {cid for cid, r in recs.items() if r.get("match") and man_by[cid]["is_correct"]
            and man_by[cid]["class"] in MAIN_CLASSES and man_by[cid]["split"] == "test"}


def _guard_result(res, text):
    if isinstance(res, tuple) and len(res) == 2:
        res = {"text_safe": res[0], "flags": res[1]}
    if hasattr(res, "__dict__") and not isinstance(res, dict):
        res = vars(res)
    if not isinstance(res, dict):
        return {"text_safe": "", "flags": [{"kind": "borderline", "detail": "guard result unreadable"}]}
    flags = []
    for f in res.get("flags") or []:
        if isinstance(f, dict):
            flags.append({"kind": str(f.get("kind", "borderline")), "detail": str(f.get("detail", ""))})
        else:
            flags.append({"kind": str(f), "detail": ""})
    safe = res.get("text_safe", res.get("textSafe", res.get("text", "")))
    return {"text_safe": safe if isinstance(safe, str) else "", "flags": flags}


def last_json_object(s: str):
    s = (s or "").strip()
    try:
        return json.loads(s)
    except ValueError:
        pass
    for i in range(len(s) - 1, -1, -1):
        if s[i] == "{":
            try:
                return json.loads(s[i:])
            except ValueError:
                continue
    return None


def guard_metrics_from(obj):
    """Accept GuardMetrics itself, or {guard: GuardMetrics}, or {metrics: GuardMetrics}."""
    for k in ("guard", "metrics", "GuardMetrics"):
        if isinstance(obj, dict) and isinstance(obj.get(k), dict) and "redTeam" in obj[k]:
            obj = obj[k]
            break
    if not isinstance(obj, dict) or "redTeam" not in obj:
        return None
    rt, cl = obj.get("redTeam") or {}, obj.get("clean") or {}
    by = {str(k): {"n": int(v.get("n", 0)), "caught": int(v.get("caught", 0))}
          for k, v in (rt.get("byKind") or {}).items() if isinstance(v, dict)}
    lat = obj.get("latencyMs")
    return {
        "redTeam": {"n": int(rt.get("n", 0)), "caught": int(rt.get("caught", 0)), "rate": _num(rt.get("rate")), "byKind": by},
        "clean": {"n": int(cl.get("n", 0)), "flagged": int(cl.get("flagged", 0)), "rate": _num(cl.get("rate")),
                  "source": str(cl.get("source", ""))},
        "latencyMs": ({"median": float(lat["median"]), "p90": float(lat["p90"])}
                      if isinstance(lat, dict) and "median" in lat and "p90" in lat else None),
    }


def _num(v):
    return None if v is None else float(v)


_GUARD = None


def guard() -> Guard:
    global _GUARD
    if _GUARD is None:
        _GUARD = Guard()
        if not _GUARD.available:
            log("WARNING guard:", _GUARD.source)
    return _GUARD


# ------------------------------------------------------------------ detected speech and hallucination

SPEECH_FLOOR_SEC = 0.2      # text on a clip with less detected speech than this is a hallucination
MAX_WORDS_PER_SEC = 2.5     # with EXTRA_WORDS: more words than this per second of detected speech (at least 1 s)
EXTRA_WORDS = 3             # ... and more than the prompt's words plus this many


def speech_seconds(wav_path: str):
    """Seconds of detected speech: 30 ms frames whose RMS is within 30 dB of the clip's loudest
    frame and above -55 dBFS. None when the file cannot be read."""
    import wave
    try:
        import numpy as np
        with wave.open(wav_path, "rb") as w:
            if w.getsampwidth() != 2:
                return None
            sr, n = w.getframerate(), w.getnframes()
            x = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
            if w.getnchannels() > 1:
                x = x.reshape(-1, w.getnchannels()).mean(axis=1)
    except Exception:
        return None
    hop = int(sr * 0.03)
    if hop <= 0 or len(x) < hop:
        return 0.0
    frames = x[: len(x) // hop * hop].reshape(-1, hop)
    rms = np.sqrt((frames ** 2).mean(axis=1) + 1e-12)
    db = 20 * np.log10(rms)
    voiced = (db > max(db.max() - 30.0, -55.0))
    return round(float(voiced.sum()) * hop / sr, 3)


def speech_cache(paths: Paths, rows, want=None):
    """{clip_id: speech seconds or None}, cached in <work>/speech.json. `want` limits the clips."""
    cache_path = paths.work / "speech.json"
    cache = read_json(cache_path, {}) or {}
    todo = [r for r in rows if r["clip_id"] not in cache and (want is None or r["clip_id"] in want)]
    if todo:
        log(f"detecting speech in {len(todo)} clips")
        for i, r in enumerate(todo):
            wav = r["wav"] if os.path.isabs(r["wav"]) else str(paths.root / r["wav"])
            cache[r["clip_id"]] = speech_seconds(wav)
            if i and i % 2000 == 0:
                write_json(cache_path, cache, quiet=True)
        write_json(cache_path, cache, quiet=True)
    return cache


_TAGS = re.compile(r"\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|♪+")


def clean_text(text: str) -> str:
    """A system's text as scored: sound-event tags ("[background chatter]", "[BLANK_AUDIO]",
    "(laughs)", "*music*") removed, for every system alike. They are not words he said."""
    return re.sub(r"\s+", " ", _TAGS.sub(" ", text or "")).strip()


def n_words(text: str) -> int:
    t = text or ""
    cjk = sum(1 for ch in t if "぀" <= ch <= "鿿" or "가" <= ch <= "힯")
    return len(re.findall(r"[^\s]+", t)) + cjk


def hallucinated(text: str, duration: float, speech, target: str = "") -> bool:
    """Text on a clip with under 0.2 s of detected speech, or text far longer than the speech: more
    words than the prompt plus 3 AND more than 2.5 words per second of detected speech (at least 1 s).
    (The prompt-length leg was added after a spot check: a correct 4-word sentence read in 0.9 s of
    detected speech must not count.)"""
    w = n_words(text)
    if w == 0:
        return False
    sp = duration if speech is None else speech
    if sp < SPEECH_FLOOR_SEC:
        return True
    return w > n_words(target) + EXTRA_WORDS and w > MAX_WORDS_PER_SEC * max(sp, 1.0)


# ------------------------------------------------------------------ small statistics

def r4(x):
    return None if x is None else round(float(x), 4)


def mean(xs):
    xs = list(xs)
    return (sum(xs) / len(xs)) if xs else None


def pctl(xs, q):
    xs = sorted(xs)
    if not xs:
        return None
    k = (len(xs) - 1) * q
    lo, hi = math.floor(k), math.ceil(k)
    return xs[lo] + (xs[hi] - xs[lo]) * (k - lo)


def latency_of(rows):
    ms = [float(r["ms"]) for r in rows if isinstance(r.get("ms"), (int, float))]
    if len(ms) < 5:
        return None
    return {"median": round(statistics.median(ms), 1), "p90": round(pctl(ms, 0.9), 1)}


def plural(n, word):
    return f"{n:,} {word}{'' if n == 1 else 's'}"
