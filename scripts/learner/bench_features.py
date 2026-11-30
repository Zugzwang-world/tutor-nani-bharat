"""The Learner Judge's features and its scoring, in plain Python (TN-03 C3, C4).

One copy, used by judge.py to train and evaluate and by the on-device service (L1a's
serve.py) to answer /check, so the live judge and the trained judge cannot drift apart:

    from bench_features import load_judge, judge_features, judge_score, judge_verdict
    J = load_judge("$DATA/models/kid/judge.json")
    f = judge_features(decode_text, target, item, lang, duration_sec, ll)  # ll: L1a's ll_* dict
    s = judge_score(J, f)            # P(read correctly), 0..1
    v = judge_verdict(J, s)          # "correct" | "close" | "wrong"

`ll` is the dict common.ll_features returns for the clip: ll_tgt_sum, ll_tgt_mean, n_tgt,
ll_dec_sum, ll_dec_mean, n_dec, ll_diff_sum, ll_diff_mean (natural log, the Kid ASR head
teacher-forced on the target text and on its own greedy decode).

judge.json: {version, engine: "on-device", classifier: "logreg"|"gbm", features: [names],
  scaler: {mean, std} | null, weights: {bias, coef} | null,        (logreg, on scaled features)
  trees: {init, learningRate, trees: [{feature, threshold, left, right, value}]} | null,  (gbm,
  raw features; at a node go left when x[feature] <= threshold; a leaf has left == -1;
  raw = init + learningRate * sum(leaf values); score = sigmoid(raw))
  thresholds: {wrong, correct}}: score < wrong -> "wrong"; score >= correct -> "correct"; else "close".
"""
from __future__ import annotations

import json
import math
import re
import struct
from pathlib import Path

import bench_common as bc

FEATURES = [
    "ll_tgt_mean", "ll_tgt_sum", "ll_dec_mean", "ll_dec_sum", "ll_diff_mean", "ll_diff_sum", "n_tgt", "n_dec",
    "edit", "sound", "match", "len_ratio", "log_duration",
    "item_CL", "item_SL", "item_W", "item_S", "item_L", "item_WD", "lang_hi",
]
LL_KEYS = ["ll_tgt_mean", "ll_tgt_sum", "ll_dec_mean", "ll_dec_sum", "ll_diff_mean", "ll_diff_sum", "n_tgt", "n_dec"]

# One shared letter-to-sound rule for English and romanised Hindi: a consonant skeleton with
# similar sounds merged and vowels reduced to five, so "mun" and "moon" or "kela" and "kelaa" are near.
_SOUND_RULES = [
    ("ph", "f"), ("bh", "b"), ("dh", "d"), ("th", "t"), ("kh", "k"), ("gh", "g"), ("jh", "j"), ("chh", "c"),
    ("ch", "c"), ("sh", "s"), ("ck", "k"), ("q", "k"), ("x", "ks"), ("z", "j"), ("w", "v"), ("c", "k"),
    ("ee", "i"), ("ea", "i"), ("ie", "i"), ("y", "i"), ("oo", "u"), ("ou", "u"), ("aa", "a"), ("ai", "e"),
    ("ay", "e"), ("au", "o"), ("ow", "o"),
]


def sound_key(s: str) -> str:
    t = re.sub(r"[^a-z]", "", (s or "").lower())
    for a, b in _SOUND_RULES:
        t = t.replace(a, b)
    return re.sub(r"(.)\1+", r"\1", t)


def sound_distance(decode: str, target: str, item: str, lang: str) -> float:
    """0 = sounds the same, 1 = nothing alike. Letters compare by identity; Devanagari goes to
    Roman first (to_roman), so a Roman decode of a Hindi word and the word itself compare."""
    S = bc.scorer()
    if item in bc.LETTER_ITEMS:
        a = S.letter_of(decode)
        b = S.letter_of(target)
        if a is not None and b is not None:
            return 0.0 if str(a).casefold() == str(b).casefold() else 1.0
    a = sound_key(S.to_roman(S.norm_text(decode, lang)))
    b = sound_key(S.to_roman(S.norm_text(target, lang)))
    if not a and not b:
        return 0.0
    return bc.levenshtein(a, b) / max(len(a), len(b), 1)


def judge_features(decode: str, target: str, item: str, lang: str, duration: float, ll: dict) -> dict:
    """`decode` is the Kid ASR head's raw text; sound-event tags are removed here, so the trainer and
    the live service cannot differ on it."""
    S = bc.scorer()
    decode = bc.clean_text(decode)
    f = {k: float(ll.get(k) or 0.0) for k in LL_KEYS}
    nd = len(S.norm_text(decode, lang).replace(" ", ""))
    nt = len(S.norm_text(target, lang).replace(" ", ""))
    f["edit"] = min(3.0, S.cer(decode, target, lang))
    f["sound"] = sound_distance(decode, target, item, lang)
    f["match"] = 1.0 if S.match(decode, target, item, lang) else 0.0
    f["len_ratio"] = min(5.0, nd / max(1, nt))
    f["log_duration"] = math.log1p(max(0.0, float(duration or 0.0)))
    for it in bc.ITEMS:
        f["item_" + it] = 1.0 if item == it else 0.0
    f["lang_hi"] = 1.0 if lang == "hi" else 0.0
    return f


def vector(f: dict, names=FEATURES):
    return [float(f.get(n, 0.0)) for n in names]


def has_ll(row: dict) -> bool:
    return all(isinstance(row.get(k), (int, float)) for k in ("ll_tgt_mean", "ll_dec_mean"))


def _sigmoid(z):
    if z >= 0:
        return 1.0 / (1.0 + math.exp(-z))
    e = math.exp(z)
    return e / (1.0 + e)


def load_judge(path) -> dict:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def judge_score(J: dict, f: dict) -> float:
    x = vector(f, J["features"])
    if J["classifier"] == "logreg":
        mu, sd = J["scaler"]["mean"], J["scaler"]["std"]
        z = J["weights"]["bias"] + sum(c * (v - m) / (s or 1.0) for c, v, m, s in zip(J["weights"]["coef"], x, mu, sd))
        return _sigmoid(z)
    T = J["trees"]
    raw = T["init"]
    x32 = [_f32(v) for v in x]  # sklearn's trees compare float32 inputs with float64 thresholds
    for t in T["trees"]:
        n = 0
        while t["left"][n] != -1:
            n = t["left"][n] if x32[t["feature"][n]] <= t["threshold"][n] else t["right"][n]
        raw += T["learningRate"] * t["value"][n]
    return _sigmoid(raw)


def _f32(v: float) -> float:
    return struct.unpack("f", struct.pack("f", v))[0]


def judge_verdict(J: dict, score: float) -> str:
    th = J["thresholds"]
    if score < th["wrong"]:
        return "wrong"
    if score >= th["correct"]:
        return "correct"
    return "close"
