// Kid Guard and Learner Mode inside one child turn (TN-03 5.3; docs/CONTRACTS.md "Learner Mode and Kid Guard").
//
// - guardChild: the child's words (Flow, typed, or the paw's speech-to-text) go through Kid Guard before the
//   brain, the `heard` line, the turn row, the turn notes or any log sees them. Only `text_safe` goes on.
//   guardText is synchronous; guard() adds one Claude Haiku check, and only for borderline text. It runs before
//   the brain request starts, so never alongside it; with a text turn it overlaps only the files and turns read.
// - guardNaniSpeech: each of Nani's sentences before it is voiced or sent. A flagged sentence is dropped (masking
//   would voice "***" mangled), its markers still go to the wall, and only the flag kinds are logged.
// - parseLearner / learnerLines: the optional `learner` field (the page's latest word checks, newest last) and the
//   one prompt line per check, e.g. `Word check: Moon — he said "mun" (close)`.
//
// Only relative imports, so the plain-Node harness (guard-turn.test.mjs) loads it with its resolve hook.
import { guard as kidGuard, guardText as kidGuardText, type GuardOptions } from "../../../lib/learner/guard";
import type { GuardFlag, GuardResult, LearnerTurnCheck, LearnerVerdict } from "../../../lib/types";

export type GuardFn = (text: string, opts?: GuardOptions) => Promise<GuardResult>;
export type GuardTextFn = (text: string, opts?: GuardOptions) => GuardResult;

/** guard() normally answers in well under this; past it the turn goes on with the synchronous result (logged). */
export const GUARD_CAP_MS = 3000;

export interface ChildGuard {
  /** What everything downstream gets: Kid Guard's masked text. "" when nothing usable is left. */
  text: string;
  flags: GuardFlag[];
  /** How long the guard took. */
  ms: number;
  /** The paw's transcript looks made up from silence or noise: the turn answers "not heard". */
  hallucination: boolean;
  /** guard() did not answer within the cap: the synchronous result was used. */
  capped: boolean;
}

export interface ChildGuardInput {
  /** The words came from audio (the paw), so a hallucination flag means "not heard". */
  audio: boolean;
  audioSec?: number;
  speechSec?: number;
}

export interface GuardDeps {
  guard?: GuardFn;
  guardText?: GuardTextFn;
  capMs?: number;
}

/** Kid Guard on the child's words. Never throws: a failing guard falls back to the synchronous checks. */
export async function guardChild(text: string, input: ChildGuardInput, deps: GuardDeps = {}): Promise<ChildGuard> {
  const g = deps.guard ?? kidGuard;
  const gt = deps.guardText ?? kidGuardText;
  const t0 = performance.now();
  const opts: GuardOptions = { who: "child" };
  if (input.audioSec !== undefined) opts.audioSec = input.audioSec;
  if (input.speechSec !== undefined) opts.speechSec = input.speechSec;
  if (!text.trim()) return { text: "", flags: [], ms: 0, hallucination: false, capped: false };
  let capped = false;
  let r: GuardResult;
  try {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cap = new Promise<null>((res) => (timer = setTimeout(() => res(null), deps.capMs ?? GUARD_CAP_MS)));
    const won = await Promise.race([g(text, opts), cap]).finally(() => clearTimeout(timer));
    if (won) r = won;
    else {
      capped = true;
      r = gt(text, opts);
    }
  } catch {
    r = safeSync(gt, text, opts);
  }
  const flags = Array.isArray(r?.flags) ? r.flags : [];
  const safe = typeof r?.text_safe === "string" ? r.text_safe.trim() : "";
  const hallucination = input.audio && flags.some((f) => f.kind === "hallucination");
  // A line that is all masked ("***") still reaches Nani, who answers it gently; a made-up paw transcript does not.
  return {
    text: hallucination ? "" : safe,
    flags,
    ms: Math.round(performance.now() - t0),
    hallucination,
    capped,
  };
}

function safeSync(gt: GuardTextFn, text: string, opts: GuardOptions): GuardResult {
  try {
    return gt(text, opts);
  } catch {
    // The guard never throws by contract; if it does, nothing unscreened goes on.
    return { text_safe: "", flags: [{ kind: "borderline", detail: "guard error" }] };
  }
}

/** Kid Guard on one of Nani's sentences (word list and topic rules). A flagged sentence is dropped. */
export function guardNaniSpeech(speech: string, gt: GuardTextFn = kidGuardText): { speech: string; dropped: boolean; kinds: string[] } {
  if (!speech) return { speech, dropped: false, kinds: [] };
  let r: GuardResult;
  try {
    r = gt(speech, { who: "nani" });
  } catch {
    return { speech, dropped: false, kinds: [] };
  }
  const flags = Array.isArray(r?.flags) ? r.flags : [];
  if (!flags.length) return { speech, dropped: false, kinds: [] };
  return { speech: "", dropped: true, kinds: [...new Set(flags.map((f) => f.kind))] };
}

/** Only a sentence's markers, for a sentence that was dropped (its wall cues still go out). */
export function markersOnly(raw: string): string {
  return (raw.match(/\[\[[^\]]*\]\]/g) ?? []).join(" ");
}

// ---------- the `learner` field ----------

const VERDICTS: readonly LearnerVerdict[] = ["correct", "close", "wrong"];
const MAX_CHECKS = 3;
/** A word or a letter: letters, marks, spaces, apostrophes and hyphens, at most 30. */
const TARGET_RE = /^\p{L}[\p{L}\p{M} '’-]{0,29}$/u;
const HEARD_MAX = 40;

/**
 * The optional `learner` form field: JSON LearnerTurnCheck[], newest last. It comes from the page, so it is checked
 * hard: at most the last 3, a known verdict, a short word for the target, and `heard` screened by Kid Guard with
 * quotes and line breaks removed. Missing or malformed: [] (the prompt is unchanged).
 */
export function parseLearner(raw: unknown, gt: GuardTextFn = kidGuardText): LearnerTurnCheck[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(v)) return [];
  const out: LearnerTurnCheck[] = [];
  for (const x of v.slice(-MAX_CHECKS)) {
    if (!x || typeof x !== "object") continue;
    const { target, verdict, heard } = x as Record<string, unknown>;
    if (typeof target !== "string" || !TARGET_RE.test(target.trim())) continue;
    if (typeof verdict !== "string" || !VERDICTS.includes(verdict as LearnerVerdict)) continue;
    let h = typeof heard === "string" ? heard : "";
    try {
      h = gt(h, { who: "child" }).text_safe;
    } catch {
      h = "";
    }
    h = h.replace(/["“”\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, HEARD_MAX).trim();
    out.push({ target: target.trim(), verdict: verdict as LearnerVerdict, heard: h });
  }
  return out;
}

/** One prompt line per check: `Word check: Moon — he said "mun" (close)`. */
export function learnerLines(checks: LearnerTurnCheck[]): string[] {
  return checks.map((c) => (c.heard ? `Word check: ${c.target} — he said "${c.heard}" (${c.verdict})` : `Word check: ${c.target} (${c.verdict})`));
}

// ---------- the paw's clip length, for the hallucination check ----------

/** An optional seconds field (`audioSec`, `speechSec`): a finite number from 0 to 120, else undefined. */
export function secondsField(v: unknown): number | undefined {
  if (typeof v !== "string" || !v.trim()) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 120 ? Math.round(n * 100) / 100 : undefined;
}
