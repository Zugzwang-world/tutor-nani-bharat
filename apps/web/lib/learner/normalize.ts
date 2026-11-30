// The one normalisation module, TypeScript side (TN-03 4.1). The twin of scripts/learner/normalize.py (lane L0): both
// pass every case in content/learner-normalize-cases.json (`node apps/web/lib/learner/normalize.test.mjs`). Read the
// Python file's docstring for the scheme; this file follows it line for line. Pure, no imports: browser, server and
// plain Node (the feature script) all load it.

const ZERO_WIDTH = new Set(["​", "‌", "‍", "⁠", "﻿"]);
const QUOTES = new Set([..."'’‘ʼ`´\"“”„‟′"]);
const CHANDRABINDU = "ँ";
const ANUSVARA = "ं";
const NUKTA = "़";
const VIRAMA = "्";
const VISARGA = "ः";

const KEEP = /^[\p{L}\p{M}\p{Nd}]$/u;
const words = (s: string) => s.split(/\s+/).filter(Boolean);

/** NFC, lower case, zero-width and quote marks removed, other punctuation to spaces; "hi" folds chandrabindu and nukta. */
export function normText(s: string | null | undefined, lang: string = "en"): string {
  const low = (s ?? "").normalize("NFC").toLowerCase();
  let out: string[] = [];
  for (const ch of low) {
    if (ZERO_WIDTH.has(ch) || QUOTES.has(ch)) continue;
    out.push(KEEP.test(ch) ? ch : " ");
  }
  if (lang === "hi") {
    const folded: string[] = [];
    for (const ch of out) {
      if (ch === CHANDRABINDU) folded.push(ANUSVARA);
      else if (ch === NUKTA) {
        if (folded.length && (folded[folded.length - 1] === "ड" || folded[folded.length - 1] === "ढ")) folded.push(ch); // ड ढ keep it
      } else folded.push(ch);
    }
    out = folded;
  }
  return words(out.join("")).join(" ");
}

// ---------- script ----------

export type Script = "devanagari" | "roman" | "mixed" | "empty";

export function scriptOf(s: string | null | undefined): Script {
  let dev = 0;
  let lat = 0;
  for (const ch of (s ?? "").normalize("NFC")) {
    const o = ch.codePointAt(0)!;
    if (o >= 0x0900 && o <= 0x097f) {
      if (/[\p{L}\p{M}]/u.test(ch)) dev++;
    } else if (/\p{L}/u.test(ch) && o < 0x0250) lat++;
  }
  if (dev && lat) return "mixed";
  if (dev) return "devanagari";
  if (lat) return "roman";
  return "empty";
}

// ---------- letters ----------

const ROMAN_NAMES: Record<string, string[]> = {
  a: ["a", "ay"], b: ["b", "bee", "be"], c: ["c", "see", "sea", "cee"], d: ["d", "dee"],
  e: ["e", "ee"], f: ["f", "ef", "eff"], g: ["g", "jee", "gee"], h: ["h", "aitch", "haitch"],
  i: ["i", "eye", "aye"], j: ["j", "jay"], k: ["k", "kay"], l: ["l", "el", "ell"],
  m: ["m", "em"], n: ["n", "en"], o: ["o", "oh"], p: ["p", "pee"],
  q: ["q", "cue", "queue", "que"], r: ["r", "are", "ar"], s: ["s", "ess", "es"],
  t: ["t", "tee", "tea"], u: ["u", "you"], v: ["v", "vee"], w: ["w", "doubleyou", "doubleu"],
  x: ["x", "ex"], y: ["y", "why", "wye"], z: ["z", "zed", "zee"],
};
const DEVA_NAMES: Record<string, string[]> = {
  a: ["ए"], b: ["बी"], c: ["सी"], d: ["डी"], e: ["ई"], f: ["एफ"], g: ["जी"],
  h: ["एच"], i: ["आई"], j: ["जे"], k: ["के"], l: ["एल"], m: ["एम"], n: ["एन"],
  o: ["ओ"], p: ["पी"], q: ["क्यू"], r: ["आर"], s: ["एस"], t: ["टी"], u: ["यू"],
  v: ["वी"], w: ["डब्ल्यू", "डबल्यू", "डबल्यु", "डबलयू"], x: ["एक्स"], y: ["वाई"],
  z: ["ज़ेड", "जेड", "ज़ैड", "जैड", "ज़ी", "ज़ेट"],
};
const NAME_TO_LETTER = new Map<string, string>();
for (const [l, names] of Object.entries(ROMAN_NAMES)) for (const n of names) NAME_TO_LETTER.set(n, l);
for (const [l, names] of Object.entries(DEVA_NAMES)) for (const n of names) NAME_TO_LETTER.set(n.normalize("NFC"), l);
const FILLERS = new Set(["letter", "the", "capital", "small", "big", "little", "uppercase", "lowercase", "alphabet", "its", "is", "it", "this", "that"]);

/** The letter a-z of a letter answer ("M", "em", "एम", "letter M"), or null. Only for letter items. */
export function letterOf(s: string | null | undefined): string | null {
  const toks = words(normText(s, "en")).filter((t) => !FILLERS.has(t));
  if (toks.length === 2 && (toks[0] === "double" || toks[0] === "डबल") && ["you", "u", "यू"].includes(toks[1])) return "w";
  if (toks.length !== 1) return null;
  const t = toks[0];
  if (NAME_TO_LETTER.has(t)) return NAME_TO_LETTER.get(t)!;
  return NAME_TO_LETTER.get(normText(t, "hi")) ?? null;
}

// ---------- transliteration ----------

const CONS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng", "च": "ch", "छ": "chh", "ज": "j", "झ": "jh",
  "ञ": "n", "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n", "त": "t", "थ": "th", "द": "d",
  "ध": "dh", "न": "n", "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r",
  "ल": "l", "ळ": "l", "व": "v", "श": "sh", "ष": "sh", "स": "s", "ह": "h",
};
const VOWELS: Record<string, string> = {
  "अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ऋ": "ri", "ए": "e", "ऐ": "ai",
  "ओ": "o", "औ": "au", "ऑ": "o", "ऍ": "e",
};
const MATRAS: Record<string, string> = {
  "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o",
  "ौ": "au", "ॉ": "o", "ॅ": "e",
};
const LABIALS = new Set([..."पफबभम"]);
const DIGITS: Record<string, string> = {};
for (let i = 0; i < 10; i++) DIGITS[String.fromCodePoint(0x0966 + i)] = String(i);

const INHERENT = null; // a consonant that still carries its inherent a
type Unit = [string, string | null];

function romanWord(word: string): string {
  const w = [...word];
  const units: Unit[] = [];
  const n = w.length;
  let i = 0;
  while (i < n) {
    const ch = w[i];
    if (ch === "ज" && w[i + 1] === VIRAMA && w[i + 2] === "ञ") {
      units.push(["gy", INHERENT]);
      i += 3;
      continue;
    }
    const last = units[units.length - 1];
    if (ch in CONS) units.push([CONS[ch], INHERENT]);
    else if (ch in VOWELS) units.push(["", VOWELS[ch]]);
    else if (ch in MATRAS) {
      if (last && last[1] === INHERENT) last[1] = MATRAS[ch];
      else units.push(["", MATRAS[ch]]);
    } else if (ch === VIRAMA) {
      if (last && last[1] === INHERENT) last[1] = "";
    } else if (ch === ANUSVARA || ch === CHANDRABINDU) {
      const nxt = i + 1 < n ? w[i + 1] : "";
      units.push([LABIALS.has(nxt) ? "m" : "n", ""]);
    } else if (ch === VISARGA) units.push(["h", ""]);
    else if (ch === NUKTA) {
      // dropped
    } else if (ch in DIGITS) units.push([DIGITS[ch], ""]);
    else units.push([ch, ""]);
    i++;
  }
  // schwa deletion 1: the final inherent a of a word of two or more syllables
  if (units.filter((u) => u[1] !== "").length >= 2 && units.length && units[units.length - 1][1] === INHERENT) units[units.length - 1][1] = "";
  // schwa deletion 2: right to left, a medial inherent a between a syllable and a consonant that carries a vowel
  for (let k = units.length - 2; k > 0; k--) {
    if (units[k][1] === INHERENT && units[k - 1][1] !== "" && units[k + 1][1] !== "" && units[k + 1][0] !== "") units[k][1] = "";
  }
  return units.map((u) => u[0] + (u[1] === INHERENT ? "a" : u[1])).join("");
}

/** Devanagari -> Roman, rule based and deliberately lossy ("naani", "nani" and "नानी" agree). Other text passes through. */
export function toRoman(s: string | null | undefined): string {
  return words(normText(s, "hi")).map(romanWord).join(" ");
}

/** Lower-case ASCII letters and digits only, doubled vowels collapsed (heera == hira). */
export function romanKey(s: string | null | undefined): string {
  let out = [...normText(s, "en")].filter((ch) => /^[a-z0-9]$/.test(ch)).join("");
  for (const [a, b] of [["aa", "a"], ["ee", "i"], ["ii", "i"], ["oo", "u"], ["uu", "u"]]) out = out.split(a).join(b);
  return out;
}

// ---------- compare ----------

const romanOf = (norm: string) => (scriptOf(norm) === "devanagari" ? toRoman(norm) : norm);

/** The system's text equals the prompt after normalising (letters by identity; Hindi across scripts). */
export function match(output: string | null | undefined, target: string | null | undefined, item: string, lang: string): boolean {
  if (item === "CL" || item === "SL") {
    const lo = letterOf(output);
    return lo !== null && lo === letterOf(target);
  }
  const a = normText(output, lang);
  const b = normText(target, lang);
  if (!a || !b) return false;
  if (a === b) return true;
  if (item === "L") return scriptOf(a) === "roman" && romanKey(a) === romanKey(toRoman(b));
  if (lang === "hi" && scriptOf(a) !== scriptOf(b)) return romanKey(romanOf(a)) === romanKey(romanOf(b));
  return false;
}

/** Levenshtein distance by code point. */
export function lev(a: string | string[], b: string | string[]): number {
  const A = typeof a === "string" ? [...a] : a;
  const B = typeof b === "string" ? [...b] : b;
  let prev = Array.from({ length: B.length + 1 }, (_, j) => j);
  for (let i = 1; i <= A.length; i++) {
    const cur = [i];
    for (let j = 1; j <= B.length; j++) cur.push(Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1)));
    prev = cur;
  }
  return prev[B.length];
}

/** Character error rate on normText, over the target's length (empty target: 0 if the output is empty too, else 1). */
export function cer(output: string | null | undefined, target: string | null | undefined, lang: string): number {
  const o = normText(output, lang);
  const t = normText(target, lang);
  if (!t) return o ? 1 : 0;
  return lev(o, t) / [...t].length;
}
