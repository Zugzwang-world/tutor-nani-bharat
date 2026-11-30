// The cloud judge's features (TN-02 5.2, TN-03 C5): the ONLY copy. Training computes its rows with this file
// (scripts/learner/cloud_features.mjs) and /api/learner computes the live row with it, so the two cannot drift.
// Input: the verbatim speech-to-text of the clip (Scribe, no keyterms), the target, the item type, the language and
// the clip's untrimmed length. Pure; no imports beyond normalize.ts.
import { cer, letterOf, lev, match, normText, romanKey, scriptOf, toRoman } from "./normalize";

export type Item = "CL" | "SL" | "W" | "S" | "L" | "WD";
export const ITEMS: Item[] = ["CL", "SL", "W", "S", "L", "WD"];

export const FEATURES = [
  "cer", // character edit distance over the target's length (normalised text), capped at 2
  "wer", // word edit distance over the target's words, capped at 2
  "phon_dist", // the same on the sound keys (one letter-to-sound rule, below), capped at 2
  "phon_exact", // the sound keys are equal
  "exact", // the text equals the prompt after normalising (match(): the dictation shortcut)
  "len_ratio", // log of (heard chars + 1) / (target chars + 1)
  "found_word", // the target found as a separate word (sentences: the share of its words found)
  "letter_match", // letter items: the letter identity matches
  "hindi_bridge", // he said the Hindi word for the English target (Chand for Moon)
  "empty", // nothing heard
  "log_dur", // log of the clip's length in seconds (untrimmed); null when unknown (the judge fills the mean)
  "item_CL",
  "item_SL",
  "item_W",
  "item_S",
  "item_L",
  "item_WD",
  "lang_hi",
] as const;
export type FeatureName = (typeof FEATURES)[number];

/** English bridge words and their Hindi (Roman): the ASER words, Nani's planner words and a few more. */
export const BRIDGE: Record<string, string[]> = {
  moon: ["chand", "chanda"], mango: ["aam"], monkey: ["bandar"], milk: ["doodh", "dudh"], mouse: ["chooha", "chuha"],
  mountain: ["pahaad", "pahad", "parvat"], mirror: ["sheesha", "shisha"], market: ["bazaar", "bazar"], music: ["gaana", "sangeet"],
  mummy: ["maa", "mummy"], bag: ["thaila", "jhola", "basta"], big: ["bada", "badi"], box: ["dabba", "dibba"], boy: ["ladka"],
  bus: ["bas"], cat: ["billi"], cow: ["gaay", "gai", "gaai"], cup: ["pyala", "katori"], dog: ["kutta", "kutte"], fan: ["pankha"],
  fat: ["mota", "moti"], fox: ["lomdi"], hen: ["murgi", "murghi"], hot: ["garam", "garm"], lip: ["hoth", "honth"],
  man: ["aadmi", "admi"], old: ["purana", "budha", "boodha"], pen: ["kalam"], rat: ["chooha", "chuha"], red: ["laal", "lal"],
  run: ["daudo", "bhago", "daud"], sit: ["baitho", "baith"], sun: ["suraj", "sooraj"], ball: ["gend"], house: ["ghar"],
  water: ["paani", "pani"], apple: ["seb"], lion: ["sher"], elephant: ["haathi", "hathi"], tree: ["ped"], flower: ["phool"],
  star: ["taara", "tara"], fish: ["machhli", "machli"], bird: ["chidiya"], book: ["kitaab", "kitab"], one: ["ek"], two: ["do"],
  three: ["teen"], four: ["chaar", "char"], five: ["paanch", "panch"],
};

const TAGS = /\[[^\]]*\]|\([^)]*\)/g;
/** Scribe's sound tags ("[background chatter]") are not speech. */
export const stripTags = (s: string | null | undefined) => (s ?? "").replace(TAGS, " ").replace(/\s+/g, " ").trim();

/**
 * One letter-to-sound rule, for English spelling and Roman Hindi alike: "moon", "mun" and "मून" give "mun"; "mango"
 * and "maingo" stay apart. Lossy on purpose; used for phon_dist and the hint, nothing else.
 */
export function soundKey(s: string | null | undefined): string {
  let t = scriptOf(s) === "roman" || scriptOf(s) === "empty" ? normText(s, "en") : toRoman(s);
  t = t.replace(/[^a-z ]/g, "");
  const rules: [RegExp, string][] = [
    [/\bkn/g, "n"],
    [/\bwr/g, "r"],
    [/ph/g, "f"],
    [/gh/g, "g"],
    [/ck/g, "k"],
    [/ch/g, "C"],
    [/sh/g, "S"],
    [/th/g, "t"],
    [/([kgjtdpb])h/g, "$1"],
    [/c(?=[eiy])/g, "s"],
    [/c/g, "k"],
    [/q/g, "k"],
    [/x/g, "ks"],
    [/w/g, "v"],
    [/z/g, "j"],
    [/(oo|ou|uu)/g, "u"],
    [/(ee|ea|ie|ii)/g, "i"],
    [/aa/g, "a"],
    [/y\b/g, "i"],
    [/([^aeiou ])e\b/g, "$1"],
    [/(.)\1+/g, "$1"],
  ];
  for (const [re, to] of rules) t = t.replace(re, to);
  return t.replace(/ /g, "");
}

export interface FeatureInput {
  verbatim: string; // the speech-to-text of the clip, no keyterms
  target: string;
  item: Item;
  lang: "en" | "hi";
  durationSec: number | null; // the clip's untrimmed length
}

const cap = (x: number, m = 2) => Math.min(m, Math.max(0, x));
const tokensOf = (s: string, lang: string) => normText(s, lang).split(" ").filter(Boolean);

function wordsFound(heard: string[], target: string[], lang: string): number {
  if (!target.length) return 0;
  const key = (w: string) => (lang === "hi" ? romanKey(scriptOf(w) === "devanagari" ? toRoman(w) : w) : w);
  const hs = new Set(heard.map(key));
  return target.filter((w) => hs.has(key(w))).length / target.length;
}

/** The feature row, in FEATURES order (log_dur may be null). */
export function featureRow(x: FeatureInput): (number | null)[] {
  const v = stripTags(x.verbatim);
  const lang = x.lang;
  const isLetter = x.item === "CL" || x.item === "SL";
  const vn = normText(v, lang);
  const tn = normText(x.target, lang);
  // Hindi across scripts: compare in Roman
  const cross = lang === "hi" && scriptOf(vn) !== scriptOf(tn) && scriptOf(vn) !== "empty";
  const vC = cross ? romanKey(toRoman(vn)) : vn;
  const tC = cross ? romanKey(toRoman(tn)) : tn;
  const cerV = cross ? (tC ? lev(vC, tC) / [...tC].length : 1) : cer(v, x.target, lang);
  const hw = tokensOf(v, lang);
  const tw = tokensOf(x.target, lang);
  const werV = tw.length ? lev(hw, tw) / tw.length : hw.length ? 1 : 0;
  const sv = soundKey(v);
  const st = soundKey(x.target);
  const phon = st ? lev(sv, st) / st.length : sv ? 1 : 0;
  const tl = letterOf(x.target);
  const letterHit = isLetter ? (letterOf(v) !== null && letterOf(v) === tl ? 1 : 0) : x.item === "L" ? (match(v, x.target, "L", lang) ? 1 : 0) : 0;
  const found = isLetter ? (hw.some((w) => letterOf(w) === tl) ? 1 : 0) : wordsFound(hw, tw, lang);
  const bridges = lang === "en" && tw.length === 1 ? BRIDGE[tw[0]] ?? [] : [];
  const hk = new Set(hw.map((w) => romanKey(scriptOf(w) === "devanagari" ? toRoman(w) : w)));
  const bridge = bridges.some((b) => hk.has(romanKey(b))) ? 1 : 0;
  const row: Record<FeatureName, number | null> = {
    cer: cap(cerV),
    wer: cap(werV),
    phon_dist: cap(phon),
    phon_exact: sv && sv === st ? 1 : 0,
    exact: match(v, x.target, x.item, lang) ? 1 : 0,
    len_ratio: Math.log(([...vC].length + 1) / ([...tC].length + 1)),
    found_word: found,
    letter_match: letterHit,
    hindi_bridge: bridge,
    empty: /[\p{L}\p{N}]/u.test(v) ? 0 : 1,
    log_dur: x.durationSec && x.durationSec > 0 ? Math.log(x.durationSec) : null,
    item_CL: x.item === "CL" ? 1 : 0,
    item_SL: x.item === "SL" ? 1 : 0,
    item_W: x.item === "W" ? 1 : 0,
    item_S: x.item === "S" ? 1 : 0,
    item_L: x.item === "L" ? 1 : 0,
    item_WD: x.item === "WD" ? 1 : 0,
    lang_hi: lang === "hi" ? 1 : 0,
  };
  return FEATURES.map((f) => row[f]);
}

/** The item type of a target when the caller did not give one: a letter, a word or a sentence, by script. */
export function itemOf(target: string, lang: "en" | "hi"): Item {
  const n = normText(target, lang).split(" ").filter(Boolean);
  const hi = lang === "hi" || scriptOf(target) === "devanagari";
  if (n.length === 1 && [...n[0]].length <= (hi ? 2 : 1)) return hi ? "L" : "CL";
  if (n.length <= 1) return hi ? "WD" : "W";
  return hi ? "WD" : "S";
}
