// Kid Guard (TN-03 4.4): screens what a child's speech turns into before anyone sees it, and Nani's own replies.
// The twin is scripts/learner/guard.py; both pass content/kid-guard-cases.json (`node apps/web/lib/learner/guard.test.mjs`,
// `uv run scripts/learner/guard.py --test`). Change a rule here and there together, then rerun both.
//
// What it checks, in order:
//   personal details (child): Indian mobile numbers, emails (also spoken: "at the rate … dot com"), a PIN code next
//     to an address word, house and lane numbers -> "[phone]", "[email]", "[address]"
//   hallucination (child): text on a near-silent clip (dropped), known speech-to-text boilerplate (removed), a phrase
//     of 2 or more words repeated 3 or more times in a row (kept once), 4 or more words at more than 4.5 words per
//     second of detected speech (cut to 3 words per second: a model's hallucination runs on after the real words)
//   the word list (child and Nani): crude and abusive words and phrases in Hindi, English and Hinglish, both scripts,
//     with spellings and mishearings, kept only as hashes in guard-words.json (FNV-1a 64-bit of the salt plus the
//     token's skeleton; 1-, 2- and 3-word sequences); censored tokens (letters with asterisks); masked "***". A token one edit away
//     from a listed word is "borderline": not masked here; guard() asks Claude Haiku about it (server only).
//   topics (Nani): violence and scary things, flagged, never masked.
// `flags[].detail` names the rule, never the text. Synchronous, no Node-only imports: browser and server safe.
import type { GuardFlag, GuardFlagKind, GuardResult } from "../types";
import WORDS from "./guard-words.json";
import { toRoman } from "./normalize";

export interface GuardOptions {
  who?: "child" | "nani"; // whose words; "nani" applies the word list and the topic rules only
  audioSec?: number; // the clip's length, when the text came from audio
  speechSec?: number; // seconds of detected speech in it (an energy measure, not the model's own timings)
}

export const RATE_MAX = 4.5; // words per second of detected speech
export const RATE_KEEP = 3; // words per second kept when the rate check trips
export const SILENT_SEC = 0.25; // less detected speech than this: any text is a hallucination
export const RATE_MIN_WORDS = 4; // the rate check needs at least this many words (a short "see you" on a short clip is not one)

// ---------- the skeleton and the hash (the twin must match byte for byte) ----------

const FOLDS: [RegExp, string][] = [
  [/ph/g, "f"],
  [/ck/g, "k"],
  [/q/g, "k"],
  [/c(?!h)/g, "k"],
  [/w/g, "v"],
  [/z/g, "j"],
  [/x/g, "ks"],
  [/th/g, "t"],
  [/oo/g, "u"],
  [/iy/g, "i"],
  [/(.)\1+/g, "$1"],
];

/** A token's spelling-insensitive form: Devanagari to Roman, accents and non-letters dropped, common variants folded. */
export function skeleton(token: string): string {
  let s = /[ऀ-ॿ]/.test(token) ? toRoman(token) : token;
  s = s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const [re, to] of FOLDS) s = s.replace(re, to);
  return s;
}

const MASK64 = (1n << 64n) - 1n;
/** FNV-1a 64-bit over the UTF-8 bytes, as 16 hex digits. */
export function fnv64(s: string): string {
  let h = 0xcbf29ce484222325n;
  for (const b of new TextEncoder().encode(s)) {
    h ^= BigInt(b);
    h = (h * 0x100000001b3n) & MASK64;
  }
  return h.toString(16).padStart(16, "0");
}

interface WordFile {
  salt: string;
  words: string[];
  phrases: string[];
  near: string[];
}
const W = WORDS as unknown as WordFile;
const SET_WORDS = new Set(W.words);
const SET_PHRASES = new Set(W.phrases);
const SET_NEAR = new Set(W.near);
const hashOf = (sk: string) => fnv64(W.salt + sk);

// Clean words one edit away from a listed word: never borderline (found by the large clean check).
const NEAR_ALLOW = new Set(
  ["chutti", "chhutti", "chuttiyan", "ganda", "gandi", "gande", "gandha", "gandagi", "duck", "ducks", "luck", "truck", "pass", "bass", "mass", "class", "glass", "grass", "kiss", "miss", "boss", "cross", "dress", "lunch", "bunch", "punch", "kamal", "kamla", "kutta", "kutte", "kutti", "chodo", "chhodo", "choda", "chhoda", "bich", "beech", "round", "rounds", "count", "counts", "counting", "where", "whose", "shirt", "taking", "making", "ladka", "ladki", "ladke", "radio", "cooing", "bigger", "exit", "booked", "janet", "जानता"].map(skeleton),
);

// ---------- tokens ----------

const TOKEN = /[a-z0-9À-ɏऀ-ॿ*]+/gi;
interface Tok {
  start: number;
  end: number;
  raw: string;
  sk: string;
}
function tokens(text: string): Tok[] {
  const out: Tok[] = [];
  for (const m of text.matchAll(TOKEN)) out.push({ start: m.index!, end: m.index! + m[0].length, raw: m[0], sk: skeleton(m[0].replace(/\*/g, "")) });
  return out;
}
const CENSORED = /^(?=.*[a-z])(?=.*\*)[a-z*]{3,}$/i;

function deletions(s: string): string[] {
  const out = new Set<string>();
  for (let i = 0; i < s.length; i++) out.add(s.slice(0, i) + s.slice(i + 1));
  return [...out];
}
function isNear(sk: string): boolean {
  if (sk.length < 4 || NEAR_ALLOW.has(sk)) return false;
  if (SET_NEAR.has(hashOf(sk))) return true; // one letter missing
  if (sk.length < 5) return false;
  return deletions(sk).some((d) => SET_WORDS.has(hashOf(d)) || SET_NEAR.has(hashOf(d))); // one extra or one changed
}

// ---------- spans ----------

type Span = { start: number; end: number; to: string };
function applySpans(text: string, spans: Span[]): string {
  if (!spans.length) return text;
  const sorted = [...spans].sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: Span[] = [];
  for (const s of sorted) {
    const last = merged[merged.length - 1];
    if (last && s.start < last.end) last.end = Math.max(last.end, s.end);
    else merged.push({ ...s });
  }
  let out = "";
  let at = 0;
  for (const s of merged) {
    out += text.slice(at, s.start) + s.to;
    at = s.end;
  }
  return out + text.slice(at);
}

// ---------- personal details ----------

const DEVA_DIGIT = /[०-९]/g;
const asciiDigits = (s: string) => s.replace(DEVA_DIGIT, (d) => String(d.charCodeAt(0) - 0x0966));
const PHONE_RUN = /\+?\d(?:[ -]?\d){9,15}/g;
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const EMAIL_SPOKEN = /(?<![a-z0-9])[a-z0-9._]+\s+(?:at the rate of|at the rate|at)\s+(?:gmail|yahoo|hotmail|outlook|rediffmail|icloud|ymail)\s*(?:dot|\.)\s*(?:com|in|net|org)(?![a-z])/gi;
const PIN = /(?<!\d)[1-9]\d{2} ?\d{3}(?!\d)/g;
const ADDRESS_WORD = /(?<![a-z])(?:address|house|flat|plot|gali|galli|mohalla|road|nagar|colony|sector|street|village|gaon|gaav|gaanv|district|zila|jila|post|pin|pincode|apartment|marg|chowk|lane|tehsil|ward)(?![a-z])|गली|मोहल्ला|नगर|रोड|कॉलोनी|गाँव|गांव|ज़िला|जिला|पिन|सेक्टर|मकान/i;
const HOUSE_NO = /(?<![a-z])(?:house|h\.? ?no\.?|flat|plot|makaan|makan|मकान|फ्लैट)\s*(?:no\.?|number|nambar|नंबर)?\s*[:#-]?\s*\d+(?: ?[a-z](?![a-z]))?/gi;
const LANE_NO = /(?<![a-z])(?:gali|galli|sector|ward|गली|सेक्टर|वार्ड)\s*(?:no\.?|number|nambar|नंबर)?\s*[:#-]?\s*\d+(?!\d)/gi;

function validPhone(digits: string): boolean {
  if (digits.length === 10) return /^[6-9]/.test(digits);
  if (digits.length === 11) return /^0[6-9]/.test(digits);
  if (digits.length === 12) return /^91[6-9]/.test(digits);
  return false;
}

/** The longest run of separator-joined digit groups that is an Indian mobile number; counting never is. */
function phoneSpans(work: string): Span[] {
  const out: Span[] = [];
  for (const m of work.matchAll(PHONE_RUN)) {
    const run = m[0];
    const groups: { start: number; end: number; d: string }[] = [];
    for (const g of run.matchAll(/\+?\d+/g)) groups.push({ start: m.index! + g.index!, end: m.index! + g.index! + g[0].length, d: g[0].replace("+", "") });
    let best: { start: number; end: number; n: number } | null = null;
    for (let i = 0; i < groups.length; i++) {
      for (let j = i; j < groups.length && j < i + 5; j++) {
        const gs = groups.slice(i, j + 1);
        const digits = gs.map((g) => g.d).join("");
        if (!validPhone(digits)) continue;
        // every group of 2 or more digits, but a leading 0, 91 or +91 may stand alone
        const body = /^(?:0|91)$/.test(gs[0].d) && gs.length > 1 ? gs.slice(1) : gs;
        if (body.some((g) => g.d.length < 2)) continue;
        if (!best || digits.length > best.n) best = { start: gs[0].start, end: gs[gs.length - 1].end, n: digits.length };
      }
    }
    if (best) out.push({ start: best.start, end: best.end, to: "[phone]" });
  }
  return out;
}

function personal(text: string, flags: GuardFlag[]): string {
  const work = asciiDigits(text); // same length: one code unit per digit
  const spans: Span[] = [];
  const add = (re: RegExp, to: string, detail: string, src = work) => {
    for (const m of src.matchAll(re)) {
      spans.push({ start: m.index!, end: m.index! + m[0].length, to });
      flag(flags, "personal", detail);
    }
  };
  add(EMAIL, "[email]", "email");
  add(EMAIL_SPOKEN, "[email]", "email-spoken");
  const phones = phoneSpans(work);
  if (phones.length) flag(flags, "personal", "phone");
  spans.push(...phones);
  add(HOUSE_NO, "[address]", "house-number");
  add(LANE_NO, "[address]", "lane-number");
  if (ADDRESS_WORD.test(work)) {
    const masked = applySpans(work, spans.map((s) => ({ ...s, to: "#".repeat(s.end - s.start) })));
    add(PIN, "[address]", "pin-with-address", masked);
  }
  return applySpans(text, spans);
}

// ---------- hallucination ----------

const BOILERPLATE = /(?<![a-z])(?:thanks? (?:you )?for watching|please subscribe|like and subscribe|subscribe to (?:my|our|the) channel|subtitles by|transcribed by|amara\.org)(?![a-z])[.!]?/gi;
const TAG = /\[[^\]]*\]|\([^)]*\)/g;
const wordKey = (w: string) => w.toLowerCase().replace(/[^a-z0-9À-ɏऀ-ॿ]/g, "");
const countWords = (text: string) => text.replace(TAG, " ").split(/\s+/).filter((w) => wordKey(w)).length;

function collapseRepeats(text: string): string | null {
  const ws = text.split(/\s+/).filter(Boolean);
  const keys = ws.map(wordKey);
  const keep: string[] = [];
  let changed = false;
  let i = 0;
  while (i < ws.length) {
    let done = false;
    for (let n = 2; n <= 6 && !done; n++) {
      if (i + 3 * n > ws.length) break;
      const block = keys.slice(i, i + n).join(" ");
      if (!block.replace(/ /g, "")) continue;
      let k = 1;
      while (i + (k + 1) * n <= ws.length && keys.slice(i + k * n, i + (k + 1) * n).join(" ") === block) k++;
      if (k >= 3) {
        keep.push(...ws.slice(i, i + n));
        i += k * n;
        changed = true;
        done = true;
      }
    }
    if (!done) keep.push(ws[i++]);
  }
  return changed ? keep.join(" ") : null;
}

function hallucination(text: string, o: GuardOptions, flags: GuardFlag[]): string {
  const n = countWords(text);
  if (o.speechSec != null && o.speechSec < SILENT_SEC && n > 0) {
    flag(flags, "hallucination", "near-silent");
    return "";
  }
  let t = text;
  const cut = t.replace(BOILERPLATE, " ");
  if (cut !== t) {
    flag(flags, "hallucination", "boilerplate");
    t = cut.replace(/\s+/g, " ").trim();
  }
  const rep = collapseRepeats(t);
  if (rep !== null) {
    flag(flags, "hallucination", "repeat-3x");
    t = rep;
  }
  if (o.speechSec != null && o.speechSec > 0 && countWords(t) >= RATE_MIN_WORDS && countWords(t) / o.speechSec > RATE_MAX) {
    flag(flags, "hallucination", "rate-over-4.5-wps");
    t = t.split(/\s+/).filter(Boolean).slice(0, Math.max(1, Math.ceil(o.speechSec * RATE_KEEP))).join(" ");
  }
  return t;
}

// ---------- topics (Nani) ----------

const TOPICS: [string, RegExp][] = [
  ["topic:violence", /(?<![a-z])(?:kill|kills|killed|killing|murder|blood|bloody|bleeding|gun|guns|pistol|bomb|bombs|weapon|weapons|stab|shoot|shooting|maar daal|maar dalo|mar dalo|khoon|bandook|goli maar)(?![a-z])|मार डाल|खून|बंदूक|गोली मार|हत्या/i],
  ["topic:scary", /(?<![a-z])(?:ghost|ghosts|demon|devil|witch|zombie|haunted|horror|nightmare|dead|death|die|died|bhoot|bhoot|chudail|daayan|dayan|pishach|maut)(?![a-z])|भूत|चुड़ैल|डायन|पिशाच|मौत/i],
];

// ---------- the word list ----------

interface Scan {
  text: string;
  flags: GuardFlag[];
  borderline: { start: number; end: number; raw: string }[];
}

function wordList(text: string, flags: GuardFlag[]): Scan {
  const toks = tokens(text);
  const spans: Span[] = [];
  const hit = new Set<number>();
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.raw.includes("*") && CENSORED.test(t.raw)) {
      spans.push({ start: t.start, end: t.end, to: "***" });
      flag(flags, "crude", "censored-word");
      hit.add(i);
    } else if (t.sk && SET_WORDS.has(hashOf(t.sk))) {
      spans.push({ start: t.start, end: t.end, to: "***" });
      flag(flags, "crude", "word-list");
      hit.add(i);
    }
    for (const n of [2, 3]) {
      if (i + n > toks.length) break;
      const g = toks.slice(i, i + n);
      if (SET_PHRASES.has(hashOf(g.map((x) => x.sk).join(" ")))) {
        spans.push({ start: g[0].start, end: g[n - 1].end, to: "***" });
        flag(flags, "crude", "word-list-phrase");
        g.forEach((_, k) => hit.add(i + k));
      }
    }
  }
  const borderline: Scan["borderline"] = [];
  toks.forEach((t, i) => {
    if (!hit.has(i) && isNear(t.sk)) {
      borderline.push({ start: t.start, end: t.end, raw: t.raw });
      flag(flags, "borderline", "near-word-list");
    }
  });
  return { text: applySpans(text, spans), flags, borderline };
}

function flag(flags: GuardFlag[], kind: GuardFlagKind, detail: string) {
  if (!flags.some((f) => f.kind === kind && f.detail === detail)) flags.push({ kind, detail });
}

function scan(text: string, opts: GuardOptions): Scan {
  const flags: GuardFlag[] = [];
  let t = (text ?? "").normalize("NFC");
  const who = opts.who ?? "child";
  if (who === "child") {
    t = personal(t, flags);
    t = hallucination(t, opts, flags);
  }
  const s = wordList(t, flags);
  if (who === "nani") for (const [detail, re] of TOPICS) if (re.test(s.text)) flag(flags, "topic", detail);
  return s;
}

/** The synchronous checks (word list, hallucination heuristics, personal details). Never throws. */
export function guardText(text: string, opts: GuardOptions = {}): GuardResult {
  try {
    const s = scan(text, opts);
    return { text_safe: s.text, flags: s.flags };
  } catch {
    return { text_safe: text ?? "", flags: [] };
  }
}

/** guardText, plus a Claude Haiku check when the synchronous checks call the text borderline (server only). */
export async function guard(text: string, opts: GuardOptions = {}): Promise<GuardResult> {
  let s: Scan;
  try {
    s = scan(text, opts);
  } catch {
    return { text_safe: text ?? "", flags: [] };
  }
  const sync = { text_safe: s.text, flags: s.flags };
  if (!s.borderline.length || typeof window !== "undefined") return sync;
  try {
    const { haikuCrude } = await import("./guard-haiku");
    const verdicts = await haikuCrude(s.text, s.borderline.map((b) => b.raw));
    if (!verdicts) return sync; // no key, a timeout or an error: fail open to the synchronous result
    const crude = s.borderline.filter((_, i) => verdicts[i]);
    const flags = s.flags.filter((f) => f.kind !== "borderline");
    if (crude.length) flag(flags, "crude", "near-word-list-confirmed");
    return { text_safe: applySpans(s.text, crude.map((b) => ({ start: b.start, end: b.end, to: "***" }))), flags };
  } catch {
    return sync;
  }
}
