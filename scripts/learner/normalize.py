#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.9"
# dependencies = []
# ///
"""TN-03: the one normalisation module for the Kid Learner Model (Python side).

A TypeScript twin (apps/web/lib/learner/normalize.ts) must give the same answers on
every case in content/learner-normalize-cases.json. Run the cases:

    uv run scripts/learner/normalize.py --test

Functions (all pure, no I/O):

  norm_text(s, lang)    NFC, lower-case, zero-width characters and quote marks removed, every other
                        punctuation or symbol turned into a space ("H.O.T." -> "h o t", so spelled-out
                        letters never equal the word), spaces collapsed. Kept: letters, combining marks
                        (Devanagari matras and virama), decimal digits, spaces.
                        lang "hi" also folds: chandrabindu U+0901 -> anusvara U+0902, and nukta U+093C is
                        dropped (ज़->ज, फ़->फ, क़->क, ख़->ख, ग़->ग, य़->य). DECISION: ड़ and ढ़ keep their
                        nukta, they are letters of the Hindi alphabet (a child who reads ड़ as ड misread it).
                        to_roman drops that nukta anyway (ड़ -> d, ढ़ -> dh, as Roman Hindi is written).
  letter_of(s)          the letter identity a-z of a letter answer, or None. Accepts "M", "m", "M.", "em",
                        "letter M", "capital M", "the letter em", "double you", English letter names in Roman
                        and in Devanagari (एम, बी, ज़ेड ...). Names that are also words (see, you, are, why,
                        oh, eye) count: call it only for letter items.
  to_roman(s)           Devanagari -> Roman, rule based. SCHEME (one, deliberately lossy so that "naani",
                        "nani" and "नानी" agree): consonants k kh g gh ng | ch chh j jh n | t th d dh n |
                        t th d dh n | p ph b bh m | y r l v | sh sh s h | ळ l, ज्ञ gy; vowels अ आ a, इ ई i,
                        उ ऊ u, ऋ ri, ए e, ऐ ai, ओ ऑ o, औ au (long and short collapse); matras the same;
                        virama kills the inherent a; the final inherent a of a word of two or more
                        syllables is dropped (सन -> san, कमल -> kamal, क -> ka); a medial inherent a between a
                        syllable and a consonant that carries a vowel is dropped, right to left (कमला ->
                        kamla, लड़का -> ladka, समझ -> samajh); anusvara and chandrabindu -> m before प फ ब भ म, else n; visarga h;
                        Devanagari digits -> 0-9; non-Devanagari characters pass through. Input goes through
                        norm_text(s, "hi") first, so output is lower-case words separated by single spaces.
  script_of(s)          "devanagari", "roman", "mixed" or "empty" (no letters).
  match(output, target, item, lang)
                        True when the system's text equals the prompt after normalising.
                        CL, SL: letter_of(output) == letter_of(target), a capital and a small letter agree.
                        L (Hindi letters): same normalised Devanagari, or a Roman output whose roman_key
                        equals roman_key(to_roman(target)).
                        W, S, WD: norm_text equality; for lang "hi" also roman_key equality across scripts.
                        An empty output never matches.
  cer(output, target, lang)
                        Levenshtein distance on norm_text, by Unicode code point, over len(norm_text(target)).
                        Empty target: 0.0 if the output is empty too, else 1.0.
  roman_key(s)          helper for cross-script comparison: lower-case letters and digits only, and the
                        doubled vowels aa ee ii oo uu collapsed to a i i u u (heera == hira).

Known limits (so nobody over-reads a score): English words that Vaani writes in Devanagari (सन for sun) are
not matched to the Roman prompt; the script metric reports them separately.
"""
import json
import sys
import unicodedata
from pathlib import Path

_ZERO_WIDTH = {"​", "‌", "‍", "⁠", "﻿"}
_QUOTES = set("'’‘ʼ`´\"“”„‟′")
_CHANDRABINDU, _ANUSVARA, _NUKTA, _VIRAMA, _VISARGA = "ँ", "ं", "़", "्", "ः"


def norm_text(s, lang="en"):
    s = unicodedata.normalize("NFC", s or "").lower()
    out = []
    for ch in s:
        if ch in _ZERO_WIDTH or ch in _QUOTES:
            continue
        cat = unicodedata.category(ch)
        if cat[0] in ("L", "M") or cat == "Nd":
            out.append(ch)
        else:
            out.append(" ")
    if lang == "hi":
        folded = []
        for ch in out:
            if ch == _CHANDRABINDU:
                folded.append(_ANUSVARA)
            elif ch == _NUKTA:
                if folded and folded[-1] in ("ड", "ढ"):  # ड ढ keep their nukta
                    folded.append(ch)
            else:
                folded.append(ch)
        out = folded
    return " ".join("".join(out).split())


# ----------------------------------------------------------------------------- script

def script_of(s):
    dev = lat = 0
    for ch in unicodedata.normalize("NFC", s or ""):
        o = ord(ch)
        cat = unicodedata.category(ch)
        if 0x0900 <= o <= 0x097F:
            if cat[0] in ("L", "M"):
                dev += 1
        elif cat[0] == "L" and (o < 0x0250):
            lat += 1
    if dev and lat:
        return "mixed"
    if dev:
        return "devanagari"
    if lat:
        return "roman"
    return "empty"


# ----------------------------------------------------------------------------- letters

_ROMAN_NAMES = {
    "a": ["a", "ay"], "b": ["b", "bee", "be"], "c": ["c", "see", "sea", "cee"], "d": ["d", "dee"],
    "e": ["e", "ee"], "f": ["f", "ef", "eff"], "g": ["g", "jee", "gee"], "h": ["h", "aitch", "haitch"],
    "i": ["i", "eye", "aye"], "j": ["j", "jay"], "k": ["k", "kay"], "l": ["l", "el", "ell"],
    "m": ["m", "em"], "n": ["n", "en"], "o": ["o", "oh"], "p": ["p", "pee"],
    "q": ["q", "cue", "queue", "que"], "r": ["r", "are", "ar"], "s": ["s", "ess", "es"],
    "t": ["t", "tee", "tea"], "u": ["u", "you"], "v": ["v", "vee"], "w": ["w", "doubleyou", "doubleu"],
    "x": ["x", "ex"], "y": ["y", "why", "wye"], "z": ["z", "zed", "zee"],
}
# Devanagari spellings of the letter names as a Hindi model writes them. Keys are NFC with the
# nukta kept first; the nukta-folded form is tried second (ज़ेड -> जेड). ज़ी (zee) must be listed
# with its nukta because folded it would read as जी (g).
_DEVA_NAMES = {
    "a": ["ए"], "b": ["बी"], "c": ["सी"], "d": ["डी"], "e": ["ई"], "f": ["एफ"], "g": ["जी"],
    "h": ["एच"], "i": ["आई"], "j": ["जे"], "k": ["के"], "l": ["एल"], "m": ["एम"], "n": ["एन"],
    "o": ["ओ"], "p": ["पी"], "q": ["क्यू"], "r": ["आर"], "s": ["एस"], "t": ["टी"], "u": ["यू"],
    "v": ["वी"], "w": ["डब्ल्यू", "डबल्यू", "डबल्यु", "डबलयू"], "x": ["एक्स"], "y": ["वाई"],
    "z": ["ज़ेड", "जेड", "ज़ैड", "जैड", "ज़ी", "ज़ेट"],
}
_NAME_TO_LETTER = {}
for _l, _names in _ROMAN_NAMES.items():
    for _n in _names:
        _NAME_TO_LETTER[_n] = _l
for _l, _names in _DEVA_NAMES.items():
    for _n in _names:
        _NAME_TO_LETTER[unicodedata.normalize("NFC", _n)] = _l
_FILLERS = {"letter", "the", "capital", "small", "big", "little", "uppercase", "lowercase", "alphabet",
            "its", "is", "it", "this", "that"}


def letter_of(s):
    toks = [t for t in norm_text(s, "en").split() if t not in _FILLERS]
    if len(toks) == 2 and toks[0] in ("double", "डबल") and toks[1] in ("you", "u", "यू"):
        return "w"
    if len(toks) != 1:
        return None
    t = toks[0]
    if t in _NAME_TO_LETTER:
        return _NAME_TO_LETTER[t]
    folded = norm_text(t, "hi")
    return _NAME_TO_LETTER.get(folded)


# ----------------------------------------------------------------------------- transliteration

_CONS = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng", "च": "ch", "छ": "chh", "ज": "j", "झ": "jh",
    "ञ": "n", "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n", "त": "t", "थ": "th", "द": "d",
    "ध": "dh", "न": "n", "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r",
    "ल": "l", "ळ": "l", "व": "v", "श": "sh", "ष": "sh", "स": "s", "ह": "h",
}
_VOWELS = {"अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ऋ": "ri", "ए": "e", "ऐ": "ai",
           "ओ": "o", "औ": "au", "ऑ": "o", "ऍ": "e"}
_MATRAS = {"ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o",
           "ौ": "au", "ॉ": "o", "ॅ": "e"}
_LABIALS = set("पफबभम")
_DIGITS = {chr(0x0966 + i): str(i) for i in range(10)}
_INHERENT = None  # marker: consonant with its inherent a (may be deleted at the end of a word)


def _roman_word(w):
    """One space-free word. Units are [text, vowel] with vowel = str, "" (none) or _INHERENT."""
    units = []
    i, n = 0, len(w)
    while i < n:
        ch = w[i]
        if ch == "ज" and w[i + 1:i + 3] == _VIRAMA + "ञ":
            units.append(["gy", _INHERENT])
            i += 3
            continue
        if ch in _CONS:
            units.append([_CONS[ch], _INHERENT])
        elif ch in _VOWELS:
            units.append(["", _VOWELS[ch]])
        elif ch in _MATRAS:
            if units and units[-1][1] is _INHERENT:
                units[-1][1] = _MATRAS[ch]
            else:
                units.append(["", _MATRAS[ch]])
        elif ch == _VIRAMA:
            if units and units[-1][1] is _INHERENT:
                units[-1][1] = ""
        elif ch == _ANUSVARA or ch == _CHANDRABINDU:
            nxt = w[i + 1] if i + 1 < n else ""
            units.append(["m" if nxt in _LABIALS else "n", ""])
        elif ch == _VISARGA:
            units.append(["h", ""])
        elif ch == _NUKTA:
            pass
        elif ch in _DIGITS:
            units.append([_DIGITS[ch], ""])
        else:
            units.append([ch, ""])
        i += 1
    # schwa deletion, 1: drop the final inherent a of a word with two or more syllables
    if sum(1 for u in units if u[1] != "") >= 2 and units and units[-1][1] is _INHERENT:
        units[-1][1] = ""
    # schwa deletion, 2: from the right, drop a medial inherent a that sits between a syllable and a
    # consonant that still carries a vowel (V C a C V: लड़का -> ladka, कमला -> kamla); never the first unit
    for i in range(len(units) - 2, 0, -1):
        if units[i][1] is _INHERENT and units[i - 1][1] != "" and units[i + 1][1] != "" and units[i + 1][0] != "":
            units[i][1] = ""
    return "".join(u[0] + ("a" if u[1] is _INHERENT else u[1]) for u in units)


def to_roman(s):
    return " ".join(_roman_word(w) for w in norm_text(s, "hi").split())


def roman_key(s):
    out = "".join(ch for ch in norm_text(s, "en") if ch.isalnum() and ch.isascii())
    for a, b in (("aa", "a"), ("ee", "i"), ("ii", "i"), ("oo", "u"), ("uu", "u")):
        out = out.replace(a, b)
    return out


# ----------------------------------------------------------------------------- compare

def _roman_of(norm):
    return to_roman(norm) if script_of(norm) == "devanagari" else norm


def match(output, target, item, lang):
    if item in ("CL", "SL"):
        lo, lt = letter_of(output), letter_of(target)
        return lo is not None and lo == lt
    a, b = norm_text(output, lang), norm_text(target, lang)
    if not a or not b:
        return False
    if a == b:
        return True
    if item == "L":
        return script_of(a) == "roman" and roman_key(a) == roman_key(to_roman(b))
    if lang == "hi" and script_of(a) != script_of(b):
        return roman_key(_roman_of(a)) == roman_key(_roman_of(b))
    return False


def _lev(a, b):
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def cer(output, target, lang):
    o, t = norm_text(output, lang), norm_text(target, lang)
    if not t:
        return 0.0 if not o else 1.0
    return _lev(o, t) / float(len(t))


# ----------------------------------------------------------------------------- the shared cases

CASES = Path(__file__).resolve().parents[2] / "content" / "learner-normalize-cases.json"


def run_case(c):
    fn = c["fn"]
    if fn == "norm_text":
        return norm_text(c["in"], c["lang"])
    if fn == "letter_of":
        return letter_of(c["in"])
    if fn == "to_roman":
        return to_roman(c["in"])
    if fn == "script_of":
        return script_of(c["in"])
    if fn == "match":
        return match(c["output"], c["target"], c["item"], c["lang"])
    if fn == "cer":
        return cer(c["output"], c["target"], c["lang"])
    raise ValueError("unknown fn " + fn)


def run_tests(path=CASES):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    ok, bad = 0, []
    for n, c in enumerate(data["cases"]):
        try:
            got = run_case(c)
        except Exception as e:  # noqa
            got = "EXC %r" % (e,)
        want = c["out"]
        same = (abs(got - want) < 1e-9) if (c["fn"] == "cer" and isinstance(got, float)) else got == want
        if same:
            ok += 1
        else:
            bad.append((n, c, got))
    for n, c, got in bad:
        print("FAIL #%d %s -> got %r" % (n, json.dumps(c, ensure_ascii=False), got))
    by_fn = {}
    for c in data["cases"]:
        by_fn[c["fn"]] = by_fn.get(c["fn"], 0) + 1
    print("normalize cases: %d passed, %d failed, %d total  %s" % (ok, len(bad), len(data["cases"]), by_fn))
    return not bad


if __name__ == "__main__":
    if "--test" in sys.argv:
        sys.exit(0 if run_tests() else 1)
    print(__doc__)
