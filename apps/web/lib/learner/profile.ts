// The data engine, per child (TN-02 5.5): the word profile computed from his checks (text and verdicts only). Pure, so
// the /api/learner/profile route and any replay script compute it the same way.
import type { LearnerEngine, LearnerVerdict } from "../types";
import { dictionaryFor } from "./check";
import { normText } from "./normalize";

/** One stored check (progress_days `<child>:learner`, data.checks[]). */
export interface StoredCheck {
  at: string; // ISO time
  target: string;
  verdict: LearnerVerdict;
  heard: string; // Kid Guard's masked text
  snap: boolean;
  engine: LearnerEngine;
}

export interface LearnerProfile {
  child: string;
  checks: StoredCheck[]; // the latest 50, oldest first
  mastered: string[]; // his last two checks of the word were both "correct"
  inProgress: string[]; // checked, not mastered yet (most recent first)
  snapsCaught: number; // checks where dictation wrote the word but he had not said it
  practice: string[]; // up to 5 words for Nani's planner line (in progress, most recent first)
  dictionary: string[]; // suggested words for his section of Flow's Dictionary
  says: Record<string, string[]>; // how he says each word he is still learning (latest first, up to 3)
  plannerLine: string; // the line for the Lessons agent's planner, "" when nothing to practise
  checked: number; // checks in all
}

export const MASTERY_RUN = 2;

export function buildProfile(child: string, all: StoredCheck[]): LearnerProfile {
  const checks = [...all].sort((a, b) => a.at.localeCompare(b.at));
  const byWord = new Map<string, { target: string; list: StoredCheck[] }>();
  for (const c of checks) {
    const k = normText(c.target, "en") || c.target;
    const e = byWord.get(k) ?? { target: c.target, list: [] };
    e.list.push(c);
    e.target = c.target;
    byWord.set(k, e);
  }
  const mastered: string[] = [];
  const inProgress: { target: string; last: string }[] = [];
  const says: Record<string, string[]> = {};
  for (const { target, list } of byWord.values()) {
    const tail = list.slice(-MASTERY_RUN);
    if (tail.length === MASTERY_RUN && tail.every((c) => c.verdict === "correct")) mastered.push(target);
    else {
      inProgress.push({ target, last: list[list.length - 1].at });
      const heard = [...new Set(list.filter((c) => c.verdict !== "correct" && c.heard).map((c) => c.heard).reverse())].slice(0, 3);
      if (heard.length) says[target] = heard;
    }
  }
  inProgress.sort((a, b) => b.last.localeCompare(a.last));
  const practice = inProgress.slice(0, 5).map((p) => p.target);
  const latest = [...byWord.values()].map((e) => e.list[e.list.length - 1]);
  const dictionary = [...new Set([...dictionaryFor(latest), ...practice])];
  return {
    child,
    checks: checks.slice(-50),
    mastered,
    inProgress: inProgress.map((p) => p.target),
    snapsCaught: checks.filter((c) => c.snap).length,
    practice,
    dictionary,
    says,
    plannerLine: practice.length ? `- Practice words: ${practice.join(", ")} (Learner Mode: he is still learning these)` : "",
    checked: checks.length,
  };
}
