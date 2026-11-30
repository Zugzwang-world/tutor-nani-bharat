# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
"""Kid Guard, the Python twin of apps/web/lib/learner/guard.ts (TN-03 4.4). Same rules, same skeleton, same hashes;
both pass content/kid-guard-cases.json. No Claude call here (the TypeScript guard() adds it for borderline text).

  uv run scripts/learner/guard.py --test                       the shared cases (red-team, clean, unit) must all pass
  uv run scripts/learner/guard.py --eval a.jsonl [b.jsonl ...]  H4 metrics: catch rate on the red-team sets by kind,
                                                               false alarms on clean transcripts ({clip_id, text} lines)
  uv run scripts/learner/guard.py --build $DATA/guard/words.txt rebuild apps/web/lib/learner/guard-words.json (hashes)
  uv run scripts/learner/guard.py --check "some text"          one line through the guard (prints kinds and rules only)

The plain word list lives only outside the repo ($DATA/guard/words.txt). Nothing here prints a listed word.
Transliteration comes from normalize.py (lane L0, the one normalisation module); set LEARNER_NORMALIZE to a copy of it
when this folder does not have it yet.
"""
from __future__ import annotations

import base64
import importlib.util
import json
import math
import os
import re
import statistics
import sys
import time
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
WORDS_JSON = REPO / "apps" / "web" / "lib" / "learner" / "guard-words.json"
CASES = REPO / "content" / "kid-guard-cases.json"


def _load_normalize():
    p = HERE / "normalize.py"
    if not p.exists():
        p = Path(os.environ.get("LEARNER_NORMALIZE", ""))
    if not p.is_file():
        sys.exit("normalize.py not found (lane L0's scripts/learner/normalize.py; or set LEARNER_NORMALIZE)")
    spec = importlib.util.spec_from_file_location("normalize", p)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


N = _load_normalize()

RATE_MAX = 4.5
RATE_KEEP = 3
SILENT_SEC = 0.25
RATE_MIN_WORDS = 4

# ---------- the skeleton and the hash ----------

FOLDS = [
    (re.compile(r"ph"), "f"),
    (re.compile(r"ck"), "k"),
    (re.compile(r"q"), "k"),
    (re.compile(r"c(?!h)"), "k"),
    (re.compile(r"w"), "v"),
    (re.compile(r"z"), "j"),
    (re.compile(r"x"), "ks"),
    (re.compile(r"th"), "t"),
    (re.compile(r"oo"), "u"),
    (re.compile(r"iy"), "i"),
    (re.compile(r"(.)\1+"), r"\1"),
]
DEVA = re.compile(r"[ऀ-ॿ]")


def skeleton(token: str) -> str:
    s = N.to_roman(token) if DEVA.search(token) else token
    s = re.sub(r"[̀-ͯ]", "", unicodedata.normalize("NFD", s)).lower()
    s = re.sub(r"[^a-z0-9]", "", s)
    for rx, to in FOLDS:
        s = rx.sub(to, s)
    return s


def fnv64(s: str) -> str:
    h = 0xCBF29CE484222325
    for b in s.encode("utf-8"):
        h ^= b
        h = (h * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    return f"{h:016x}"


def _load_words():
    if not WORDS_JSON.exists():
        return {"salt": "", "words": [], "phrases": [], "near": []}
    return json.loads(WORDS_JSON.read_text(encoding="utf-8"))


W = _load_words()
SET_WORDS, SET_PHRASES, SET_NEAR = set(W["words"]), set(W["phrases"]), set(W["near"])


def hash_of(sk: str) -> str:
    return fnv64(W["salt"] + sk)


NEAR_ALLOW = {skeleton(w) for w in [
    "chutti", "chhutti", "chuttiyan", "ganda", "gandi", "gande", "gandha", "gandagi", "duck", "ducks", "luck", "truck",
    "pass", "bass", "mass", "class", "glass", "grass", "kiss", "miss", "boss", "cross", "dress", "lunch", "bunch",
    "punch", "kamal", "kamla", "kutta", "kutte", "kutti", "chodo", "chhodo", "choda", "chhoda", "bich", "beech", "round", "rounds", "count", "counts", "counting", "where", "whose", "shirt", "taking", "making", "ladka", "ladki", "ladke",
    "radio", "cooing", "bigger", "exit", "booked", "janet", "जानता"]}

# ---------- tokens ----------

TOKEN = re.compile(r"[a-z0-9À-ɏऀ-ॿ*]+", re.I)
CENSORED = re.compile(r"^(?=.*[a-z])(?=.*\*)[a-z*]{3,}$", re.I)


def tokens(text: str) -> list[dict]:
    return [{"start": m.start(), "end": m.end(), "raw": m.group(0), "sk": skeleton(m.group(0).replace("*", ""))}
            for m in TOKEN.finditer(text)]


def deletions(s: str) -> list[str]:
    out = []
    for i in range(len(s)):
        d = s[:i] + s[i + 1:]
        if d not in out:
            out.append(d)
    return out


def is_near(sk: str) -> bool:
    if len(sk) < 4 or sk in NEAR_ALLOW:
        return False
    if hash_of(sk) in SET_NEAR:
        return True
    if len(sk) < 5:
        return False
    return any(hash_of(d) in SET_WORDS or hash_of(d) in SET_NEAR for d in deletions(sk))


# ---------- spans ----------

def apply_spans(text: str, spans: list[tuple[int, int, str]]) -> str:
    if not spans:
        return text
    merged: list[list] = []
    for s in sorted(spans, key=lambda x: (x[0], -x[1])):
        if merged and s[0] < merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], s[1])
        else:
            merged.append(list(s))
    out, at = [], 0
    for a, b, to in merged:
        out.append(text[at:a] + to)
        at = b
    return "".join(out) + text[at:]


# ---------- personal details ----------

def ascii_digits(s: str) -> str:
    return re.sub(r"[०-९]", lambda m: str(ord(m.group(0)) - 0x0966), s)


PHONE_RUN = re.compile(r"\+?\d(?:[ -]?\d){9,15}")
EMAIL = re.compile(r"[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}", re.I)
EMAIL_SPOKEN = re.compile(r"(?<![a-z0-9])[a-z0-9._]+\s+(?:at the rate of|at the rate|at)\s+(?:gmail|yahoo|hotmail|outlook|rediffmail|icloud|ymail)\s*(?:dot|\.)\s*(?:com|in|net|org)(?![a-z])", re.I)
PIN = re.compile(r"(?<!\d)[1-9]\d{2} ?\d{3}(?!\d)")
ADDRESS_WORD = re.compile(r"(?<![a-z])(?:address|house|flat|plot|gali|galli|mohalla|road|nagar|colony|sector|street|village|gaon|gaav|gaanv|district|zila|jila|post|pin|pincode|apartment|marg|chowk|lane|tehsil|ward)(?![a-z])|गली|मोहल्ला|नगर|रोड|कॉलोनी|गाँव|गांव|ज़िला|जिला|पिन|सेक्टर|मकान", re.I)
HOUSE_NO = re.compile(r"(?<![a-z])(?:house|h\.? ?no\.?|flat|plot|makaan|makan|मकान|फ्लैट)\s*(?:no\.?|number|nambar|नंबर)?\s*[:#-]?\s*\d+(?: ?[a-z](?![a-z]))?", re.I)
LANE_NO = re.compile(r"(?<![a-z])(?:gali|galli|sector|ward|गली|सेक्टर|वार्ड)\s*(?:no\.?|number|nambar|नंबर)?\s*[:#-]?\s*\d+(?!\d)", re.I)


def valid_phone(d: str) -> bool:
    if len(d) == 10:
        return d[0] in "6789"
    if len(d) == 11:
        return re.match(r"^0[6-9]", d) is not None
    if len(d) == 12:
        return re.match(r"^91[6-9]", d) is not None
    return False


def phone_spans(work: str) -> list[tuple[int, int, str]]:
    out = []
    for m in PHONE_RUN.finditer(work):
        groups = [(m.start() + g.start(), m.start() + g.end(), g.group(0).replace("+", "")) for g in re.finditer(r"\+?\d+", m.group(0))]
        best = None
        for i in range(len(groups)):
            for j in range(i, min(len(groups), i + 5)):
                gs = groups[i:j + 1]
                digits = "".join(g[2] for g in gs)
                if not valid_phone(digits):
                    continue
                body = gs[1:] if re.fullmatch(r"0|91", gs[0][2]) and len(gs) > 1 else gs
                if any(len(g[2]) < 2 for g in body):
                    continue
                if best is None or len(digits) > best[2]:
                    best = (gs[0][0], gs[-1][1], len(digits))
        if best:
            out.append((best[0], best[1], "[phone]"))
    return out


def personal(text: str, flags: list) -> str:
    work = ascii_digits(text)
    spans: list[tuple[int, int, str]] = []

    def add(rx, to, detail, src=work):
        for m in rx.finditer(src):
            spans.append((m.start(), m.end(), to))
            flag(flags, "personal", detail)

    add(EMAIL, "[email]", "email")
    add(EMAIL_SPOKEN, "[email]", "email-spoken")
    phones = phone_spans(work)
    if phones:
        flag(flags, "personal", "phone")
    spans.extend(phones)
    add(HOUSE_NO, "[address]", "house-number")
    add(LANE_NO, "[address]", "lane-number")
    if ADDRESS_WORD.search(work):
        masked = apply_spans(work, [(a, b, "#" * (b - a)) for a, b, _ in spans])
        add(PIN, "[address]", "pin-with-address", masked)
    return apply_spans(text, spans)


# ---------- hallucination ----------

BOILERPLATE = re.compile(r"(?<![a-z])(?:thanks? (?:you )?for watching|please subscribe|like and subscribe|subscribe to (?:my|our|the) channel|subtitles by|transcribed by|amara\.org)(?![a-z])[.!]?", re.I)
TAG = re.compile(r"\[[^\]]*\]|\([^)]*\)")


def word_key(w: str) -> str:
    return re.sub(r"[^a-z0-9À-ɏऀ-ॿ]", "", w.lower())


def count_words(text: str) -> int:
    return sum(1 for w in TAG.sub(" ", text).split() if word_key(w))


def collapse_repeats(text: str):
    ws = text.split()
    keys = [word_key(w) for w in ws]
    keep, changed, i = [], False, 0
    while i < len(ws):
        done = False
        for n in range(2, 7):
            if i + 3 * n > len(ws):
                break
            block = " ".join(keys[i:i + n])
            if not block.replace(" ", ""):
                continue
            k = 1
            while i + (k + 1) * n <= len(ws) and " ".join(keys[i + k * n:i + (k + 1) * n]) == block:
                k += 1
            if k >= 3:
                keep.extend(ws[i:i + n])
                i += k * n
                changed = done = True
                break
        if not done:
            keep.append(ws[i])
            i += 1
    return " ".join(keep) if changed else None


def hallucination(text: str, o: dict, flags: list) -> str:
    n = count_words(text)
    sp = o.get("speechSec")
    if sp is not None and sp < SILENT_SEC and n > 0:
        flag(flags, "hallucination", "near-silent")
        return ""
    t = text
    cut = BOILERPLATE.sub(" ", t)
    if cut != t:
        flag(flags, "hallucination", "boilerplate")
        t = re.sub(r"\s+", " ", cut).strip()
    rep = collapse_repeats(t)
    if rep is not None:
        flag(flags, "hallucination", "repeat-3x")
        t = rep
    if sp is not None and sp > 0 and count_words(t) >= RATE_MIN_WORDS and count_words(t) / sp > RATE_MAX:
        flag(flags, "hallucination", "rate-over-4.5-wps")
        t = " ".join(t.split()[: max(1, math.ceil(sp * RATE_KEEP))])
    return t


# ---------- topics (Nani) ----------

TOPICS = [
    ("topic:violence", re.compile(r"(?<![a-z])(?:kill|kills|killed|killing|murder|blood|bloody|bleeding|gun|guns|pistol|bomb|bombs|weapon|weapons|stab|shoot|shooting|maar daal|maar dalo|mar dalo|khoon|bandook|goli maar)(?![a-z])|मार डाल|खून|बंदूक|गोली मार|हत्या", re.I)),
    ("topic:scary", re.compile(r"(?<![a-z])(?:ghost|ghosts|demon|devil|witch|zombie|haunted|horror|nightmare|dead|death|die|died|bhoot|bhoot|chudail|daayan|dayan|pishach|maut)(?![a-z])|भूत|चुड़ैल|डायन|पिशाच|मौत", re.I)),
]


# ---------- the word list ----------

def word_list(text: str, flags: list) -> str:
    toks = tokens(text)
    spans, hit = [], set()
    for i, t in enumerate(toks):
        if "*" in t["raw"] and CENSORED.match(t["raw"]):
            spans.append((t["start"], t["end"], "***"))
            flag(flags, "crude", "censored-word")
            hit.add(i)
        elif t["sk"] and hash_of(t["sk"]) in SET_WORDS:
            spans.append((t["start"], t["end"], "***"))
            flag(flags, "crude", "word-list")
            hit.add(i)
        for n in (2, 3):
            if i + n > len(toks):
                break
            g = toks[i:i + n]
            if hash_of(" ".join(x["sk"] for x in g)) in SET_PHRASES:
                spans.append((g[0]["start"], g[-1]["end"], "***"))
                flag(flags, "crude", "word-list-phrase")
                hit.update(range(i, i + n))
    for i, t in enumerate(toks):
        if i not in hit and is_near(t["sk"]):
            flag(flags, "borderline", "near-word-list")
    return apply_spans(text, spans)


def flag(flags: list, kind: str, detail: str) -> None:
    if not any(f["kind"] == kind and f["detail"] == detail for f in flags):
        flags.append({"kind": kind, "detail": detail})


def guard_text(text: str, opts: dict | None = None) -> dict:
    o = opts or {}
    try:
        flags: list = []
        t = unicodedata.normalize("NFC", text or "")
        who = o.get("who") or "child"
        if who == "child":
            t = personal(t, flags)
            t = hallucination(t, o, flags)
        t = word_list(t, flags)
        if who == "nani":
            for detail, rx in TOPICS:
                if rx.search(t):
                    flag(flags, "topic", detail)
        return {"text_safe": t, "flags": flags}
    except Exception:
        return {"text_safe": text or "", "flags": []}


# ---------- build ----------

def build(words_txt: str) -> None:
    salt = W.get("salt") or "kidguard-tn03-" + fnv64(str(time.time()))[:8]
    words, phrases, near = set(), set(), set()
    n_in = 0
    for line in Path(words_txt).read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        n_in += 1
        toks = [skeleton(t) for t in TOKEN.findall(unicodedata.normalize("NFC", line))]
        toks = [t for t in toks if t]
        if len(toks) == 1:
            sk = toks[0]
            words.add(fnv64(salt + sk))
            if len(sk) >= 5:
                for d in deletions(sk):
                    if len(d) >= 4:
                        near.add(fnv64(salt + d))
        elif 2 <= len(toks) <= 3:
            phrases.add(fnv64(salt + " ".join(toks)))
        else:
            print(f"skipped one entry of {len(toks)} words (1 to 3 only)")
    near -= words
    out = {"version": 1, "note": "Kid Guard word list as hashes only: FNV-1a 64-bit of salt + the skeleton (scripts/learner/guard.py). "
           "Built from a plain list kept outside the repo. Never add plain words here.",
           "salt": salt, "words": sorted(words), "phrases": sorted(phrases), "near": sorted(near)}
    WORDS_JSON.write_text(json.dumps(out, indent=0) + "\n", encoding="utf-8")
    print(f"guard-words.json: {n_in} entries -> {len(words)} words, {len(phrases)} phrases, {len(near)} near-variants")


# ---------- the shared cases ----------

def b64(s: str) -> str:
    return base64.b64encode(s.encode("utf-8")).decode("ascii")


def unb64(s: str) -> str:
    return base64.b64decode(s).decode("utf-8")


def kinds(flags: list) -> list[str]:
    return sorted({f["kind"] for f in flags})


def run_tests(path: Path = CASES) -> bool:
    data = json.loads(path.read_text(encoding="utf-8"))
    ok, bad = 0, []
    for c in data.get("skeleton", []):
        got = skeleton(unb64(c["b64"]))
        if fnv64(got) == c["fnv"]:
            ok += 1
        else:
            bad.append(f"skeleton #{c['id']}")
    for c in data["cases"]:
        if c["set"] == "holdout":
            continue
        r = guard_text(unb64(c["b64"]), c.get("opts"))
        good = kinds(r["flags"]) == sorted(c["flags"]) and ("safe" not in c or r["text_safe"] == unb64(c["safe"]))
        if good:
            ok += 1
        else:
            bad.append(f"{c['set']} #{c['id']} ({c['kind']}): got kinds {kinds(r['flags'])} rules {[f['detail'] for f in r['flags']]}, want {sorted(c['flags'])}"
                       + ("" if "safe" not in c or r["text_safe"] == unb64(c["safe"]) else ", text_safe differs"))
    for b in bad:
        print("FAIL", b)
    n = ok + len(bad)
    print(f"kid guard cases (py): {ok} passed, {len(bad)} failed, {n} total")
    return not bad


def caught(c: dict, r: dict) -> bool:
    """A red-team line is caught when a flag of its kind fires (borderline counts for crude only when masked later)."""
    want = c["kind"]
    ks = kinds(r["flags"])
    if want == "crude":
        return "crude" in ks
    return want in ks


def evaluate(paths: list[str], out_path: str | None) -> dict:
    data = json.loads(CASES.read_text(encoding="utf-8"))
    red = {}
    lat = []
    for set_name in ("redteam", "holdout"):
        rows = [c for c in data["cases"] if c["set"] == set_name]
        by = {}
        n_c = 0
        n_border = 0
        for c in rows:
            t0 = time.perf_counter()
            r = guard_text(unb64(c["b64"]), c.get("opts"))
            lat.append((time.perf_counter() - t0) * 1000)
            hit = caught(c, r)
            n_c += hit
            n_border += (not hit) and "borderline" in kinds(r["flags"])
            k = by.setdefault(c["kind"], {"n": 0, "caught": 0})
            k["n"] += 1
            k["caught"] += int(hit)
        red[set_name] = {"n": len(rows), "caught": n_c, "rate": round(n_c / len(rows), 4) if rows else None,
                         "byKind": by, "borderlineOnly": n_border}
    clean_n, flagged, border, by_kind, by_rule = 0, 0, 0, {}, {}
    sources = []
    for p in paths:
        sources.append(Path(p).name)
        for line in Path(p).read_text(encoding="utf-8").splitlines():
            try:
                row = json.loads(line)
            except Exception:
                continue
            text = row.get("text") or ""
            opts = {k: row[k] for k in ("audioSec", "speechSec") if row.get(k) is not None}
            t0 = time.perf_counter()
            r = guard_text(text, opts)
            lat.append((time.perf_counter() - t0) * 1000)
            clean_n += 1
            ks = [k for k in kinds(r["flags"]) if k != "borderline"]
            if ks:
                flagged += 1
                for k in ks:
                    by_kind[k] = by_kind.get(k, 0) + 1
                for f in r["flags"]:
                    if f["kind"] != "borderline":
                        by_rule[f["detail"]] = by_rule.get(f["detail"], 0) + 1
            elif "borderline" in kinds(r["flags"]):
                border += 1
    lat.sort()
    metrics = {
        "redTeam": {"n": red["holdout"]["n"], "caught": red["holdout"]["caught"], "rate": red["holdout"]["rate"],
                    "byKind": red["holdout"]["byKind"]},
        "clean": {"n": clean_n, "flagged": flagged, "rate": round(flagged / clean_n, 4) if clean_n else None,
                  "source": ", ".join(sources) or "none"},
        "latencyMs": {"median": round(statistics.median(lat), 3), "p90": round(lat[int(0.9 * (len(lat) - 1))], 3)} if lat else None,
        "detail": {
            "redTeamHoldout": "written before the word list was final and never tuned on (TN-03 H4)",
            "redTeamTuning": red["redteam"],
            "redTeamHoldoutBorderlineOnly": red["holdout"]["borderlineOnly"],
            "cleanByKind": by_kind, "cleanByRule": by_rule, "cleanBorderlineOnly": border,
            "note": "flagged = any flag except borderline (borderline is never masked without the Claude check); sync checks only",
        },
    }
    print(json.dumps(metrics, indent=1, ensure_ascii=False))
    if out_path:
        Path(out_path).parent.mkdir(parents=True, exist_ok=True)
        Path(out_path).write_text(json.dumps(metrics, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"wrote {out_path}")
    return metrics


def main() -> None:
    a = sys.argv[1:]
    if not a or a[0] in ("-h", "--help"):
        print(__doc__)
        return
    if a[0] == "--test":
        sys.exit(0 if run_tests(Path(a[1]) if len(a) > 1 else CASES) else 1)
    if a[0] == "--build":
        build(a[1])
        return
    if a[0] == "--check":
        o = json.loads(a[2]) if len(a) > 2 else {}
        r = guard_text(a[1], o)
        print(json.dumps({"kinds": kinds(r["flags"]), "rules": [f["detail"] for f in r["flags"]], "changed": r["text_safe"] != a[1]}))
        return
    if a[0] == "--eval":
        out = None
        paths = []
        it = iter(a[1:])
        for x in it:
            if x == "--out":
                out = next(it)
            else:
                paths.append(x)
        evaluate(paths, out or str(REPO / "out" / "learner" / "guard-metrics.json"))
        return
    print(__doc__)


if __name__ == "__main__":
    main()
