// The cloud judge (TN-02 5.2, TN-03 C4, C5): logistic regression on the scaled features of features.ts, with weights and
// thresholds from content/learner-judge.json (written by scripts/learner/cloud_judge.py). score < wrong -> "wrong",
// score >= correct -> "correct", between -> "close" ("phir se bolo", never "wrong"). Until the weights exist (status
// "placeholder") a plain rule stands in, and `model` says "rule" so the route and the page can say so.
import JUDGE from "../../../../content/learner-judge.json";
import type { LearnerVerdict } from "../types";
import type { LearnerJudgeFile } from "./content-types";
import { FEATURES, featureRow, type FeatureInput } from "./features";

export interface JudgeResult {
  verdict: LearnerVerdict;
  score: number; // 0..1: how sure the judge is that he read the target correctly
  model: "trained" | "rule";
}

const RULE_THRESHOLDS = { wrong: 0.35, correct: 0.75 };

export const judgeFile = JUDGE as unknown as LearnerJudgeFile;

/** The file's weights are usable: same features in the same order, and all the numbers present. */
export function trained(f: LearnerJudgeFile = judgeFile): boolean {
  return (
    !!f.weights &&
    !!f.scaler &&
    !!f.thresholds &&
    f.features.length === FEATURES.length &&
    f.features.every((n, i) => n === FEATURES[i]) &&
    f.weights.coef.length === FEATURES.length
  );
}

export function verdictOf(score: number, t: { wrong: number; correct: number }, evidence = true): LearnerVerdict {
  if (score < t.wrong) return "wrong";
  if (score >= t.correct && evidence) return "correct";
  return "close";
}

/** Never "correct" without textual evidence (cloud_judge.py, EVIDENCE): the prompt or the letter matched, the word was
 * found, or the CER is at most `cerMax`. Without an `evidence` field in the file, every row counts as evidence. */
export function evidenceOf(row: (number | null)[], f: LearnerJudgeFile = judgeFile): boolean {
  const ev = (f as LearnerJudgeFile & { evidence?: { cerMax: number } }).evidence;
  if (!ev) return true;
  const get = (n: (typeof FEATURES)[number]) => row[FEATURES.indexOf(n)] ?? 0;
  return !!(get("exact") || get("letter_match") || get("found_word") >= 1 || get("cer") <= ev.cerMax);
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/** The trained model's score for a feature row (nulls take the training mean). */
export function scoreRow(row: (number | null)[], f: LearnerJudgeFile = judgeFile): number {
  const { mean, std } = f.scaler!;
  let z = f.weights!.bias;
  row.forEach((x, i) => {
    const v = x ?? mean[i];
    z += f.weights!.coef[i] * ((v - mean[i]) / (std[i] || 1));
  });
  return sigmoid(z);
}

/** The stand-in before training: only an exact match (or the right letter) is "correct"; near sounds are "close". */
function ruleScore(row: (number | null)[]): number {
  const get = (n: (typeof FEATURES)[number]) => row[FEATURES.indexOf(n)] ?? 0;
  if (get("empty")) return 0.1;
  if (get("exact") || get("letter_match")) return 0.9;
  if (get("hindi_bridge")) return 0.5;
  return 0.7 * (1 - Math.min(1, (get("cer") + get("phon_dist")) / 2));
}

export function judge(x: FeatureInput, f: LearnerJudgeFile = judgeFile): JudgeResult {
  const row = featureRow(x);
  if (trained(f)) {
    const raw = scoreRow(row, f);
    const ev = evidenceOf(row, f);
    // without evidence the score shown stays under the "correct" line, so score and verdict agree
    const score = ev ? raw : Math.min(raw, f.thresholds!.correct - 0.001);
    return { verdict: verdictOf(raw, f.thresholds!, ev), score, model: "trained" };
  }
  const score = ruleScore(row);
  return { verdict: verdictOf(score, RULE_THRESHOLDS), score, model: "rule" };
}
