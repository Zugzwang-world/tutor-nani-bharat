// The schemas of record for the Learner Mode numbers in content/ (TN-03). Python writes these files
// (scripts/learner/), the /wispr-flow page, the README, the deck and the video read them. Every number shown
// anywhere comes from one of these files. A value not measured yet is null, and the page shows it as pending.
// docs/CONTRACTS.md, "Learner Mode", describes each field in words.

export type ItemType = "CL" | "SL" | "W" | "S" | "L" | "WD";
export type ItemGroup = ItemType | "letters" | "words" | "sentences" | "all";
export type Lang = "en" | "hi";
export type Status = "placeholder" | "partial" | "measured";

/** One measured cell: a system on one slice of the held-out children. */
export interface BenchRow {
  system: string; // BenchSystem.id
  lang: Lang;
  item: ItemGroup;
  slice: "class1-3" | "all"; // "children in classes 1 to 3" (TN-03 C6) or every held-out child
  prompts: "seen" | "unseen" | "all"; // TN-03 C7: new children on seen prompts, or on prompts held out of training
  condition: string; // in words, e.g. "test children (held out), raw clips"
  nClips: number;
  nChildren: number;
  nCorrect: number; // clips the examiner marked read correctly
  nMisread: number;
  exact: number | null; // exact match after normalising, on correct readings (0..1)
  cer: number | null; // character error rate on correct readings
  letterAcc: number | null; // letters only: letter identity right, on correct readings
  snapRate: number | null; // on misreads: the system's text equals the prompt, so the mistake is hidden
  scriptDevanagari: number | null; // Hindi items: share of outputs in Devanagari (the rest Roman or mixed)
  hallucinationRate: number | null; // share of clips whose text is far longer than the speech in the clip
  latencyMs: { median: number; p90: number } | null; // per clip on this Mac (or the round trip, for cloud)
}

export interface BenchSystem {
  id: string; // e.g. "whisper-small-hf", "whisper-small-cpp", "whisper-small-cpp-prompted", "vaani-small", "scribe", "scribe-keyterm", "kid-asr", "wispr-flow"
  label: string; // e.g. "OpenAI Whisper small (transformers, greedy)"
  kind: "open" | "cloud" | "ours" | "dictation";
  runtime: string; // e.g. "transformers on MPS, this Mac" or "ElevenLabs API"
  indicative: boolean; // true for the Wispr Flow sample (n = 50, played through speakers)
  note?: string;
}

/** A text example for "what dictation hides" (no audio is ever shown or played). */
export interface BenchExample {
  target: string;
  item: ItemType;
  read: "correct" | "misread"; // the examiner's label
  lines: { system: string; text: string }[]; // guarded text
  judge: { verdict: "correct" | "close" | "wrong"; score: number } | null;
}

export interface GuardMetrics {
  redTeam: { n: number; caught: number; rate: number | null; byKind: Record<string, { n: number; caught: number }> };
  clean: { n: number; flagged: number; rate: number | null; source: string }; // false alarms on clean test transcripts
  latencyMs: { median: number; p90: number } | null;
}

/** content/wispr-bench.json */
export interface WisprBench {
  version: 1;
  status: Status;
  generatedAt: string | null; // ISO time
  command: string; // "uv run scripts/learner/run.py all"
  credit: string; // "Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0."
  dataset: {
    children: number | null; // classes 1 to 3, Hindi RJ and UP
    clips: number | null;
    hours: number | null;
    split: { asr: number; judge: number; dev: number; test: number } | null; // children per split
    misreadShare: Partial<Record<ItemType, number>> | null; // on the test children
    heldoutPrompts: Partial<Record<ItemType, number>> | null;
  };
  systems: BenchSystem[];
  rows: BenchRow[];
  examples: BenchExample[];
  guard: GuardMetrics | null;
  headline: {
    snapRate: number | null; // the dictation snap rate the hero shows
    snapSystem: string | null; // which system it is for
    judgeBalancedAcc: number | null; // the on-device judge on test children, English sentences
    judgeAcc: number | null;
    paperBaseline: 0.86; // the dataset paper's sentence accuracy (its test set differs)
    fieldBar: 0.95; // the paper's bar for field use
    children: number | null; // held-out children tested
    clips: number | null;
  };
}

/** One judge's results on the test children (TN-03 C3, C4). */
export interface JudgeMetrics {
  condition: string;
  nClips: number;
  nChildren: number;
  nCorrect: number;
  nMisread: number;
  accuracy: number | null;
  balancedAccuracy: number | null;
  falseAlarmRate: number | null; // a correct reading judged "wrong"
  misreadCaught: number | null; // share of misreads judged "wrong" or "close"
  verdicts: { correct: number; close: number; wrong: number } | null; // counts
  confusion: { label: "correct" | "misread"; verdict: "correct" | "close" | "wrong"; n: number }[] | null;
  byItem: Partial<Record<ItemType, { n: number; accuracy: number | null; balancedAccuracy: number | null }>> | null;
  shortcut: { system: string; balancedAccuracy: number | null }[] | null; // "his text equals the prompt" with each dictation system
}

/** content/learner-judge.json: the cloud judge (TypeScript, inside /api/learner), trained on Scribe-without-keyterms features. */
export interface LearnerJudgeFile {
  version: 1;
  status: Status;
  engine: "cloud";
  trainedOn: string; // e.g. "Scribe v3 transcripts (no keyterms) of the judge children's clips"
  features: string[]; // names, in order; computed only by apps/web/lib/learner/features.ts
  scaler: { mean: number[]; std: number[] } | null;
  weights: { bias: number; coef: number[] } | null; // logistic regression on the scaled features
  thresholds: { wrong: number; correct: number } | null; // score < wrong → "wrong"; score ≥ correct → "correct"; between → "close"
  metrics: { test: JudgeMetrics | null; dev: JudgeMetrics | null };
}

export interface Hypothesis {
  id: "H1" | "H2" | "H3" | "H4" | "H5";
  claim: string;
  held: boolean | null; // null: not tested
  result: string; // one plain sentence with its number
}

/** content/kid-model.json: the Kid Learner Model's summary. The weights stay on this Mac. */
export interface KidModelFile {
  version: 1;
  status: Status;
  name: "Kid Learner Model";
  base: string; // "openai/whisper-small" (or whisper-base, TN-03 C1)
  lora: { r: number; alpha: number; dropout: number; targets: string[]; trainableParams: number } | null;
  training: {
    clips: number;
    children: number;
    steps: number;
    epochs: number;
    minutes: number;
    secondsPerStep: number;
    bestStep: number;
    devCer: { step: number; cer: number }[];
  } | null;
  asr: { rows: BenchRow[] } | null; // the Kid ASR head's bench rows (also in wispr-bench.json)
  judge: { features: string[]; classifier: string; thresholds: { wrong: number; correct: number } | null; test: JudgeMetrics | null; dev: JudgeMetrics | null } | null;
  hypotheses: Hypothesis[];
  weights: { where: string; license: string; huggingFace: string | null };
  onDevice: { service: string; latencyMs: { median: number; p90: number } | null };
  credit: string;
}

/** content/learner-engine.json: the data engine's replay of held-out children (TN-03 5.2). */
export interface LearnerEngineFile {
  version: 1;
  status: Status;
  label: string; // "a replay of held-out children from a public dataset"
  children: number | null;
  wordsChecked: number | null;
  mastered: number | null; // child-word pairs judged correct
  inProgress: number | null;
  mistakesCaught: number | null; // misreads the judge flagged
  hiddenByDictation: number | null; // of those, misreads a dictation system wrote as the prompt (snaps the judge recovered)
  dictionarySuggestions: number | null;
  guardFlags: Partial<Record<"crude" | "hallucination" | "personal" | "borderline" | "topic", number>> | null;
  masteryCurve: { checks: number; masteredShare: number }[] | null; // mastered share as each child's checks accumulate, averaged
  children_examples: { child: string; mastered: string[]; inProgress: string[]; caught: number }[] | null; // anonymised (k-0001…)
}
