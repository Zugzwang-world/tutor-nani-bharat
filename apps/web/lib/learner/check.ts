// The pure pieces of one Learner Mode check (TN-02 5.3): today's bridge words from the planner, the default targets,
// what he said for a target, the snap, Nani's one-line hint and the Dictionary words. Browser and server safe.
import { sectionLines } from "../files-pure";
import type { LearnerCheck } from "../types";
import { BRIDGE, soundKey, stripTags, type Item } from "./features";
import { guardText } from "./guard";
import { letterOf, lev, match, normText, romanKey, scriptOf, toRoman } from "./normalize";

export interface BridgePair {
  en: string; // "Moon"
  hi: string[]; // ["chand"]
}

/** planner.md's "## Today" line "- Bridge words: Moon (chand), Mango (aam), …, Mummy" -> pairs. None: []. */
export function bridgePairs(plannerMd: string): BridgePair[] {
  const head = /^-?\s*bridge words\s*:/i;
  const line = sectionLines(plannerMd ?? "", "## Today").find((l) => head.test(l));
  if (!line) return [];
  const out: BridgePair[] = [];
  for (const item of line.replace(head, "").split(",")) {
    const m = item.trim().match(/^([^()]*?)\s*(?:\(([^)]*)\))?$/);
    if (!m || !m[1].trim()) continue;
    out.push({ en: m[1].trim(), hi: (m[2] ?? "").split("/").map((s) => s.trim()).filter(Boolean) });
  }
  return out.slice(0, 50);
}

/** Words of a text in Roman (Devanagari transliterated), normalised. */
export function romanWords(text: string): string[] {
  const t = stripTags(text);
  return normText(scriptOf(t) === "roman" || scriptOf(t) === "empty" ? t : toRoman(t), "en").split(" ").filter(Boolean);
}

const sameWord = (a: string, b: string) => a === b || romanKey(a) === romanKey(b) || (soundKey(a) !== "" && soundKey(a) === soundKey(b));

/**
 * The default targets: today's bridge words whose English form Flow's text contains, in either script ("Moon" or
 * "मून" -> Moon). A Hindi answer ("Chand!") is not an attempt at the English word, so it is never checked against it
 * (TN-03 run call, the reviewer's pass). None found and Flow wrote one Roman letter: that letter. Else none.
 */
export function defaultTargets(flowText: string, pairs: BridgePair[]): string[] {
  const ws = romanWords(flowText);
  const out: string[] = [];
  for (const p of pairs) {
    const forms = [p.en].map((f) => normText(f, "en")).filter(Boolean);
    if (ws.some((w) => forms.some((f) => sameWord(w, f)))) out.push(p.en);
  }
  if (out.length) return [...new Set(out)].slice(0, 5);
  const one = stripTags(flowText).replace(/[.!?,]+$/g, "").trim();
  if (/^[A-Za-z]$/.test(one)) return [one];
  return [];
}

/** Targets that Kid Guard passes: a crude or personal target (Flow's one word, or a supplied one) is dropped, never
 * echoed into the check, the hint, the Dictionary or the stored profile. */
export function safeTargets(targets: string[]): string[] {
  return targets.filter((t) => !guardText(t, { who: "child" }).flags.some((f) => f.kind === "crude" || f.kind === "personal"));
}

/** What he said for this target: the nearest word heard (words), the letter (letters), the whole line (sentences). */
export function heardFor(verbatim: string, target: string, item: Item, lang: "en" | "hi"): string {
  const v = stripTags(verbatim);
  if (item === "S" || !v) return v;
  const words = v.split(/\s+/).filter(Boolean);
  if (item === "CL" || item === "SL") return words.find((w) => letterOf(w) === letterOf(target)) ?? v;
  const t = soundKey(target);
  let best = words[0];
  let bestD = Infinity;
  for (const w of words) {
    const d = lev(soundKey(w), t) + (normText(w, lang) === normText(target, lang) ? -1 : 0);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best.replace(/[.!?,;:]+$/g, "");
}

/** The text names the target exactly (no sound-alike): a separate word, the letter, or the whole prompt. */
function namesExactly(text: string, target: string, item: Item, lang: "en" | "hi"): boolean {
  const t = stripTags(text);
  if (!t) return false;
  if (match(t, target, item, lang)) return true;
  if (item === "CL" || item === "SL") return t.split(/\s+/).some((w) => letterOf(w) === letterOf(target));
  const tw = normText(target, lang);
  if (tw.includes(" ")) return normText(t, lang).includes(tw);
  return normText(t, lang).split(" ").includes(tw) || (lang === "hi" && romanWords(t).some((w) => romanKey(w) === romanKey(toRoman(tw))));
}

/** A snap: Flow's (or the paw's) text shows the target, but the verbatim pass does not. Dictation hid the gap. */
export function isSnap(flowText: string, verbatim: string, target: string, item: Item, lang: "en" | "hi"): boolean {
  const flowHas = namesExactly(flowText, target, item, lang) || romanWords(flowText).some((w) => romanKey(w) === romanKey(target));
  return flowHas && !namesExactly(verbatim, target, item, lang);
}

const LONG = ["oo", "ee", "aa", "ai", "ou", "ow", "ay"];

/** One short line for Nani: "oo lamba: Mooon", "pehla sound M: Moon", "mere saath bolo: Moon", "shabaash: Moon". */
export function hintFor(target: string, heard: string, verdict: LearnerCheck["verdict"]): string {
  const T = target.trim();
  if (verdict === "correct") return `shabaash: ${T}`;
  const t = T.toLowerCase();
  const h = normText(heard, "en");
  for (const v of LONG) {
    const at = t.indexOf(v);
    if (at >= 0 && !h.includes(v)) return `${v} lamba: ${T.slice(0, at)}${T.slice(at, at + 2)}${T[at + 1]}${T.slice(at + 2)}`;
  }
  const h0 = h.replace(/[^a-z]/g, "")[0];
  if (h0 && t[0] && /[a-z]/.test(t[0]) && h0 !== t[0]) return `pehla sound ${T[0].toUpperCase()}: ${T}`;
  return `mere saath bolo: ${T}`;
}

/** Suggested words for Flow's Dictionary from these checks: the targets he is still learning (spelled right), and the
 * Hindi bridge word when he used it. */
export function dictionaryFor(checks: Pick<LearnerCheck, "target" | "verdict" | "snap" | "heard">[]): string[] {
  const out: string[] = [];
  for (const c of checks) {
    if (c.verdict !== "correct" || c.snap) out.push(c.target);
    const hi = BRIDGE[normText(c.target, "en")] ?? [];
    const hw = romanWords(c.heard);
    for (const b of hi) if (hw.some((w) => romanKey(w) === romanKey(b))) out.push(b);
  }
  return [...new Set(out)];
}
