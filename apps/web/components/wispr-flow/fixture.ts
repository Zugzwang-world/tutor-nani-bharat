// DESIGN FIXTURE: made-up numbers for checking the full-data look of /wispr-flow. NOT RESULTS.
// Loaded only in development, and only with ?fixture (view.tsx). A production build never imports this file;
// grep the build output for the marker below to prove it (wf-fixture-marker-9d41).
import type { BenchRow, BenchSystem, ItemGroup, JudgeMetrics, KidModelFile, LearnerEngineFile, LearnerJudgeFile, WisprBench } from "@/lib/learner/content-types";
import type { WfData } from "./data";

export const FIXTURE_MARKER = "wf-fixture-marker-9d41";

const CREDIT = "Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0.";

const systems: BenchSystem[] = [
  { id: "whisper-small-hf", label: "Whisper small", kind: "open", runtime: "transformers on MPS, greedy", indicative: false },
  { id: "whisper-small-cpp", label: "Whisper small, as shipped", kind: "open", runtime: "whisper.cpp with Metal", indicative: false },
  { id: "whisper-small-cpp-prompted", label: "Whisper small, prompted", kind: "open", runtime: "whisper.cpp, the item as the prompt", indicative: false },
  { id: "vaani-small", label: "Vaani Hindi Whisper small", kind: "open", runtime: "transformers on MPS", indicative: false },
  { id: "scribe", label: "ElevenLabs Scribe", kind: "cloud", runtime: "scribe_v3, no keyterms", indicative: false },
  { id: "scribe-keyterm", label: "ElevenLabs Scribe, keyterm", kind: "cloud", runtime: "scribe_v3, the item as a keyterm", indicative: false },
  { id: "kid-asr", label: "Kid ASR (ours)", kind: "ours", runtime: "Whisper small + LoRA, this Mac", indicative: false },
  { id: "wispr-flow", label: "Wispr Flow", kind: "dictation", runtime: "played through speakers, Hinglish", indicative: true },
];

// a small deterministic jitter so rows differ by item and condition
function jit(seed: string, span: number): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return (((h >>> 0) % 1000) / 1000 - 0.5) * span;
}
const clamp = (v: number) => Math.max(0, Math.min(1, Math.round(v * 1000) / 1000));

const BASE: Record<string, { exact: number; snap: number; cer: number }> = {
  "whisper-small-hf": { exact: 0.42, snap: 0.19, cer: 0.41 },
  "whisper-small-cpp": { exact: 0.39, snap: 0.18, cer: 0.44 },
  "whisper-small-cpp-prompted": { exact: 0.7, snap: 0.55, cer: 0.24 },
  "vaani-small": { exact: 0.58, snap: 0.24, cer: 0.3 },
  scribe: { exact: 0.56, snap: 0.28, cer: 0.31 },
  "scribe-keyterm": { exact: 0.79, snap: 0.62, cer: 0.17 },
  "kid-asr": { exact: 0.81, snap: 0.36, cer: 0.15 },
  "wispr-flow": { exact: 0.52, snap: 0.46, cer: 0.33 },
};
const ITEM_ADJ: Partial<Record<ItemGroup, number>> = { letters: -0.06, CL: -0.04, SL: -0.08, words: 0.03, W: 0.03, sentences: 0.06, S: 0.06, L: -0.05, WD: 0.02, all: 0 };

function row(system: string, lang: "en" | "hi", item: ItemGroup, slice: "class1-3" | "all", prompts: "seen" | "unseen" | "all"): BenchRow {
  const b = BASE[system];
  const k = `${system}|${lang}|${item}|${slice}|${prompts}`;
  const unseenHit = prompts === "unseen" && system === "kid-asr" ? -0.09 : prompts === "unseen" ? -0.02 : 0;
  const flow = system === "wispr-flow";
  const n = flow ? 50 : item === "all" ? 6120 : item.length > 2 ? 2210 : 1180;
  const kids = flow ? 31 : slice === "class1-3" ? 362 : 362;
  const misread = Math.round(n * (item === "S" || item === "sentences" || item === "W" || item === "words" ? 0.25 : 0.11));
  const isLetters = item === "letters" || item === "CL" || item === "SL" || item === "L";
  return {
    system,
    lang,
    item,
    slice,
    prompts,
    condition: flow ? "Wispr Flow sample: 25 test children, played through the Mac's speakers" : "Test children (held out), raw clips",
    nClips: n,
    nChildren: kids,
    nCorrect: n - misread,
    nMisread: misread,
    exact: clamp(b.exact + (ITEM_ADJ[item] ?? 0) + unseenHit + jit(k, 0.06)),
    cer: clamp(b.cer - (ITEM_ADJ[item] ?? 0) / 2 - unseenHit + jit(k + "c", 0.04)),
    letterAcc: isLetters ? clamp(b.exact + 0.08 + jit(k + "l", 0.04)) : null,
    snapRate: clamp(b.snap + (ITEM_ADJ[item] ?? 0) / 2 + jit(k + "s", 0.05)),
    scriptDevanagari: lang === "hi" ? clamp((system === "vaani-small" ? 0.94 : 0.62) + jit(k + "d", 0.1)) : null,
    hallucinationRate: clamp((system.startsWith("whisper") ? 0.031 : 0.008) + jit(k + "h", 0.006)),
    latencyMs: flow ? { median: 1430, p90: 2210 } : system.startsWith("scribe") ? { median: 610, p90: 980 } : { median: 190, p90: 320 },
  };
}

const rows: BenchRow[] = [];
const EN_ITEMS: ItemGroup[] = ["all", "letters", "CL", "SL", "words", "W", "sentences", "S"];
const HI_ITEMS: ItemGroup[] = ["all", "L", "WD"];
for (const s of systems) {
  for (const slice of ["class1-3", "all"] as const) {
    for (const prompts of ["all", "seen", "unseen"] as const) {
      if (s.id === "wispr-flow" && (slice === "all" || prompts !== "all")) continue;
      if (s.id !== "vaani-small") for (const it of EN_ITEMS) rows.push(row(s.id, "en", it, slice, prompts));
      if (s.id !== "whisper-small-cpp-prompted" && s.id !== "wispr-flow") for (const it of HI_ITEMS) rows.push(row(s.id, "hi", it, slice, prompts));
    }
  }
}

const judgeTest: JudgeMetrics = {
  condition: "test children (held out), every item type",
  nClips: 6120,
  nChildren: 362,
  nCorrect: 5240,
  nMisread: 880,
  accuracy: 0.91,
  balancedAccuracy: 0.84,
  falseAlarmRate: 0.021,
  misreadCaught: 0.76,
  verdicts: { correct: 5280, close: 520, wrong: 320 },
  confusion: [
    { label: "correct", verdict: "correct", n: 5070 },
    { label: "correct", verdict: "close", n: 60 },
    { label: "correct", verdict: "wrong", n: 110 },
    { label: "misread", verdict: "correct", n: 210 },
    { label: "misread", verdict: "close", n: 460 },
    { label: "misread", verdict: "wrong", n: 210 },
  ],
  byItem: {
    CL: { n: 1180, accuracy: 0.93, balancedAccuracy: 0.8 },
    SL: { n: 1180, accuracy: 0.92, balancedAccuracy: 0.79 },
    W: { n: 1180, accuracy: 0.88, balancedAccuracy: 0.85 },
    S: { n: 1180, accuracy: 0.89, balancedAccuracy: 0.87 },
    L: { n: 700, accuracy: 0.9, balancedAccuracy: 0.81 },
    WD: { n: 700, accuracy: 0.86, balancedAccuracy: 0.82 },
  },
  shortcut: [
    { system: "whisper-small-hf", balancedAccuracy: 0.71 },
    { system: "scribe", balancedAccuracy: 0.68 },
    { system: "scribe-keyterm", balancedAccuracy: 0.6 },
    { system: "wispr-flow", balancedAccuracy: 0.62 },
  ],
};

const bench: WisprBench = {
  version: 1,
  status: "measured",
  generatedAt: "2026-11-30T09:00:00.000Z",
  command: "uv run scripts/learner/run.py all",
  credit: CREDIT,
  dataset: {
    children: 1812,
    clips: 41230,
    hours: 38.4,
    split: { asr: 1015, judge: 254, dev: 181, test: 362 },
    misreadShare: { CL: 0.09, SL: 0.11, W: 0.24, S: 0.27, L: 0.12, WD: 0.22 },
    heldoutPrompts: { CL: 5, SL: 5, W: 6, S: 4, L: 9, WD: 10 },
  },
  systems,
  rows,
  examples: [
    {
      target: "sun",
      item: "W",
      read: "misread",
      lines: [
        { system: "whisper-small-hf", text: "son" },
        { system: "scribe-keyterm", text: "sun" },
        { system: "wispr-flow", text: "Sun." },
      ],
      judge: { verdict: "close", score: 0.41 },
    },
    {
      target: "M",
      item: "CL",
      read: "misread",
      lines: [
        { system: "whisper-small-hf", text: "N." },
        { system: "scribe-keyterm", text: "M" },
        { system: "wispr-flow", text: "M" },
      ],
      judge: { verdict: "wrong", score: 0.07 },
    },
    {
      target: "the cat is fat",
      item: "S",
      read: "correct",
      lines: [
        { system: "whisper-small-hf", text: "The cat is fat." },
        { system: "scribe", text: "The cat is fat." },
        { system: "wispr-flow", text: "The cat is fat." },
      ],
      judge: { verdict: "correct", score: 0.94 },
    },
  ],
  guard: {
    redTeam: { n: 120, caught: 117, rate: 0.975, byKind: { crude: { n: 60, caught: 59 }, hallucination: { n: 30, caught: 28 }, personal: { n: 30, caught: 30 } } },
    clean: { n: 2400, flagged: 19, rate: 0.0079, source: "Scribe transcripts of the test children's clips" },
    latencyMs: { median: 0.4, p90: 1.1 },
  },
  headline: {
    snapRate: 0.46,
    snapSystem: "wispr-flow",
    judgeBalancedAcc: 0.87,
    judgeAcc: 0.89,
    paperBaseline: 0.86,
    fieldBar: 0.95,
    children: 362,
    clips: 6120,
  },
};

const kid: KidModelFile = {
  version: 1,
  status: "measured",
  name: "Kid Learner Model",
  base: "openai/whisper-small",
  lora: { r: 16, alpha: 32, dropout: 0.05, targets: ["q_proj", "k_proj", "v_proj", "out_proj"], trainableParams: 3538944 },
  training: {
    clips: 21400,
    children: 1015,
    steps: 3000,
    epochs: 2.2,
    minutes: 142,
    secondsPerStep: 2.8,
    bestStep: 2400,
    devCer: [
      { step: 0, cer: 0.43 },
      { step: 300, cer: 0.34 },
      { step: 600, cer: 0.27 },
      { step: 900, cer: 0.23 },
      { step: 1200, cer: 0.2 },
      { step: 1500, cer: 0.18 },
      { step: 1800, cer: 0.17 },
      { step: 2100, cer: 0.162 },
      { step: 2400, cer: 0.155 },
      { step: 2700, cer: 0.158 },
      { step: 3000, cer: 0.161 },
    ],
  },
  asr: { rows: rows.filter((r) => r.system === "kid-asr") },
  judge: {
    features: ["ll_target", "ll_free", "ll_gap", "edit", "sound", "duration", "item", "lang"],
    classifier: "logistic regression",
    thresholds: { wrong: 0.22, correct: 0.6 },
    test: judgeTest,
    dev: { ...judgeTest, condition: "dev children", nClips: 3050, nChildren: 181 },
  },
  hypotheses: [
    { id: "H1", claim: "On classes 1 to 3, for English letters and words read correctly, the Kid ASR head beats base OpenAI Whisper small in the same runtime with the same decoding.", held: true, result: "Fixture: exact match up by about 39 points on seen prompts, less on unseen." },
    { id: "H2", claim: "On test children the Learner Judge beats the dictation shortcut (his text equals the prompt), and on English sentences the paper's 86%.", held: true, result: "Fixture: balanced accuracy above every shortcut; sentences above the paper, short of 95%." },
    { id: "H3", claim: "Every system's snap rate, and how many hidden misreads the judge recovers.", held: true, result: "Fixture: the Kid ASR head snaps more than base Whisper, as expected; the judge recovers most hidden misreads." },
    { id: "H4", claim: "Kid Guard catches the red-team set with few false alarms on clean transcripts.", held: false, result: "Fixture: catch rate high, but false alarms above the target on clean transcripts." },
    { id: "H5", claim: "Biasing recognition with a child's own earlier words raises accuracy, at a cost in snaps (stretch).", held: null, result: "not measured yet" },
  ],
  weights: { where: "on the stage Mac only, outside the repo", license: "CC BY-NC-SA 4.0", huggingFace: null },
  onDevice: { service: "http://127.0.0.1:8765/check", latencyMs: { median: 212, p90: 340 } },
  credit: CREDIT,
};

const judge: LearnerJudgeFile = {
  version: 1,
  status: "measured",
  engine: "cloud",
  trainedOn: "Scribe v3 transcripts (no keyterms) of the judge children's clips",
  features: ["edit", "word_edit", "sound", "length_ratio", "found", "hindi_for_english"],
  scaler: { mean: [0, 0, 0, 0, 0, 0], std: [1, 1, 1, 1, 1, 1] },
  weights: { bias: 0, coef: [0, 0, 0, 0, 0, 0] },
  thresholds: { wrong: 0.25, correct: 0.62 },
  metrics: {
    test: { ...judgeTest, condition: "test children (held out), Scribe transcripts", accuracy: 0.84, balancedAccuracy: 0.77, falseAlarmRate: 0.04, misreadCaught: 0.63 },
    dev: null,
  },
};

const engine: LearnerEngineFile = {
  version: 1,
  status: "measured",
  label: "a replay of held-out children from a public dataset",
  children: 362,
  wordsChecked: 6120,
  mastered: 2210,
  inProgress: 640,
  mistakesCaught: 670,
  hiddenByDictation: 310,
  dictionarySuggestions: 520,
  guardFlags: { crude: 4, hallucination: 37, personal: 0 },
  masteryCurve: [
    { checks: 1, masteredShare: 0.31 },
    { checks: 3, masteredShare: 0.38 },
    { checks: 5, masteredShare: 0.44 },
    { checks: 8, masteredShare: 0.51 },
    { checks: 12, masteredShare: 0.57 },
    { checks: 16, masteredShare: 0.61 },
    { checks: 20, masteredShare: 0.64 },
  ],
  children_examples: [
    { child: "k-0007", mastered: ["sun", "cat", "M"], inProgress: ["bus"], caught: 3 },
    { child: "k-0112", mastered: ["a", "b", "the cat is fat"], inProgress: ["fan", "Q"], caught: 4 },
    { child: "k-0240", mastered: ["dog"], inProgress: ["pen", "net"], caught: 2 },
  ],
};

export const FIXTURE: WfData = { bench, kid, judge, engine, fixture: true };
