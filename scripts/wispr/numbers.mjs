#!/usr/bin/env node
// One source for the numbers in the deck, the video and the README.
//
//   node scripts/wispr/numbers.mjs           refreshes the derived numbers in docs/deck/numbers.json, then fills README.md
//   node scripts/wispr/numbers.mjs --check   writes nothing; exits 1 if a derived number or the README is stale
//
// The source is docs/deck/numbers.json. docs/video/numbers.json is a symlink to it, so the video reads the same file.
// The deck reads it through {{KEY}} (scripts/deck/build_deck.py); the video the same way (scripts/video/video_kit.py).
// The README and the Flow settings sheet have no builder, so this script fills them: a number sits between markers, `<!--n:KEY-->value<!--/n-->`,
// and this script rewrites the value. Never type a number between the markers.
//
// Derived (computed here, never typed):
//   KIDS_5_8_MILLION_OURS   our own arithmetic: CENSUS_AGED_5_9_MILLION x 4 / 5, to one decimal (assumes the five single
//                           ages 5 to 9 are equally large; the census is from 2011)
//   DICTIONARY_ROWS         lines in docs/wispr/dictionary.csv (written by scripts/wispr/export.mjs)
//   SNIPPET_COUNT           entries in docs/wispr/snippets.json
//   LEARNER_*               the Learner Mode numbers (TN-03), read from content/wispr-bench.json, kid-model.json,
//                           learner-judge.json and learner-engine.json (written by `uv run scripts/learner/run.py all`).
//                           The unit is inside the value ("37%", "412 ms", "1,234"), so a deck line or a README line
//                           never adds one; a value not measured (null in the JSON) reads "not run", and the Wispr Flow
//                           sample, when it was not run, reads "not run in this round" (TN-05: nothing reads "pending").
//                           Listed in LEARNER_KEYS below, each with the JSON path it is read from.
// Where each sourced number comes from: docs/deck/numbers.md.
//
// Two marker systems, kept apart:
//   <!--n:KEY-->value<!--/n-->            README.md and docs/spec/flow-settings.md; this script fills them.
//   <!-- numbers:NAME --> ... <!-- /numbers:NAME -->   blocks (tables and sentences) in docs/learner/*.md; the bench script
//                                          (scripts/learner/run.py) fills them. This script never touches docs/learner/.
// `uv run scripts/learner/run.py all` should end by running this script, so one command refreshes everything.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CHECK = process.argv.includes("--check");
const NUMBERS = join(ROOT, "docs/deck/numbers.json");
const FILES = ["README.md", "docs/spec/flow-settings.md"]; // files with <!--n:KEY--> markers

const numbers = JSON.parse(readFileSync(NUMBERS, "utf8"));
const stale = [];

// derived numbers
const census = parseFloat(numbers.CENSUS_AGED_5_9_MILLION);
numbers.KIDS_5_8_MILLION_OURS = (Math.round(((census * 4) / 5) * 10) / 10).toFixed(1);

const dict = join(ROOT, "docs/wispr/dictionary.csv");
if (existsSync(dict)) numbers.DICTIONARY_ROWS = String(readFileSync(dict, "utf8").split("\n").filter(Boolean).length);
const snips = join(ROOT, "docs/wispr/snippets.json");
if (existsSync(snips)) numbers.SNIPPET_COUNT = String(JSON.parse(readFileSync(snips, "utf8")).length);

// ---- Learner Mode numbers (TN-03) ----
const readJson = (rel) => {
  const f = join(ROOT, rel);
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null;
};
const bench = readJson("content/wispr-bench.json") ?? {};
const kid = readJson("content/kid-model.json") ?? {};
const judge = readJson("content/learner-judge.json") ?? {};
const engine = readJson("content/learner-engine.json") ?? {};

const PENDING = "not run"; // a value that was not measured (TN-05: never the word "pending")
const SAMPLE_PENDING = "not run in this round"; // the Wispr Flow loopback sample was not run in this round (TN-03R, TN-05)
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const pct = (v) => (isNum(v) ? `${(Math.round(v * 1000) / 10).toFixed(1).replace(/\.0$/, "")}%` : PENDING);
const count = (v) => (isNum(v) ? v.toLocaleString("en-US") : PENDING);
const ms = (v) => (isNum(v) ? `${Math.round(v)} ms` : PENDING);
const hours = (v) => (isNum(v) ? `${(Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, "")} hours` : PENDING);
const held = (id) => {
  const h = (kid.hypotheses ?? []).find((x) => x.id === id);
  if (!h || h.held === null || h.held === undefined) return "was not run";
  if (!h.held) return "did not hold";
  return /^held, narrowly/i.test(h.result ?? "") ? "held narrowly" : "held"; // the bench writes "Held, narrowly" when a hypothesis held by the rule set in advance and no more
};
// The five hypotheses in one sentence, neighbours with the same verdict joined: "H1 held, H2 held narrowly, H3 and H4 did not hold, H5 was not run".
const hypothesesSummary = () => {
  const out = [];
  for (const id of ["H1", "H2", "H3", "H4", "H5"]) {
    const v = held(id);
    const last = out[out.length - 1];
    if (last && last.v === v) last.ids.push(id);
    else out.push({ ids: [id], v });
  }
  return out.map((g) => `${g.ids.join(" and ")} ${g.v}`).join(", ");
};
const headline = bench.headline ?? {};
const judgeTest = kid.judge?.test ?? judge.metrics?.test ?? null; // the on-device judge's test metrics, else the cloud judge's
const sysLabel = (id) => (bench.systems ?? []).find((x) => x.id === id)?.label ?? id ?? null;
// The Wispr Flow sample's snap rate: among rows for system "wispr-flow" in English with a snap rate, the "all" item group, else the row with the most misreads.
const flowRows = (bench.rows ?? []).filter((r) => r.system === "wispr-flow" && r.lang === "en" && isNum(r.snapRate));
const flowRow = flowRows.find((r) => r.item === "all") ?? [...flowRows].sort((a, b) => (b.nMisread ?? 0) - (a.nMisread ?? 0))[0] ?? null;
const bar = isNum(headline.fieldBar) ? headline.fieldBar : 0.95;
const paper = isNum(headline.paperBaseline) ? headline.paperBaseline : 0.86;
const gap = isNum(headline.judgeAcc) ? Math.round((bar - headline.judgeAcc) * 1000) / 10 : null; // percentage points from the field bar

// key -> [value, the JSON path it comes from]. Add a key here, then use <!--n:KEY--> in the README or {{KEY}} in the deck.
const LEARNER_KEYS = {
  LEARNER_STATUS: [bench.status ?? "placeholder", "wispr-bench.json status"],
  LEARNER_CREDIT: [bench.credit ?? "Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0.", "wispr-bench.json credit"],
  LEARNER_PAPER_BASELINE: [pct(paper), "wispr-bench.json headline.paperBaseline"],
  LEARNER_FIELD_BAR: [pct(bar), "wispr-bench.json headline.fieldBar"],
  LEARNER_DATASET_CHILDREN: [count(bench.dataset?.children), "wispr-bench.json dataset.children"],
  LEARNER_DATASET_CLIPS: [count(bench.dataset?.clips), "wispr-bench.json dataset.clips"],
  LEARNER_DATASET_HOURS: [hours(bench.dataset?.hours), "wispr-bench.json dataset.hours"],
  LEARNER_TEST_CHILDREN: [count(headline.children), "wispr-bench.json headline.children"],
  LEARNER_TEST_CLIPS: [count(headline.clips), "wispr-bench.json headline.clips"],
  LEARNER_SNAP_RATE: [pct(headline.snapRate), "wispr-bench.json headline.snapRate"],
  LEARNER_SNAP_SYSTEM: [headline.snapSystem ? sysLabel(headline.snapSystem) : PENDING, "wispr-bench.json headline.snapSystem (label from systems[])"],
  LEARNER_FLOW_SAMPLE: [flowRow ? `${pct(flowRow.snapRate)} snap rate on ${count(flowRow.nClips)} clips (indicative, played through a speaker)` : SAMPLE_PENDING, "the two keys below, in one phrase; when the sample was not run it reads \"not run in this round\""],
  LEARNER_FLOW_SNAP_RATE: [flowRow ? pct(flowRow.snapRate) : PENDING,'wispr-bench.json rows, system "wispr-flow", lang en, item "all" else most misreads'],
  LEARNER_FLOW_SAMPLE_N: [flowRow ? `${count(flowRow.nClips)} clips` : PENDING, "the same row's nClips"],
  LEARNER_JUDGE_ACC: [pct(headline.judgeAcc), "wispr-bench.json headline.judgeAcc (English sentences, test children)"],
  LEARNER_JUDGE_BAL_ACC: [pct(headline.judgeBalancedAcc), "wispr-bench.json headline.judgeBalancedAcc"],
  LEARNER_JUDGE_GAP_TO_BAR: [gap === null ? PENDING : gap > 0 ? `${gap} points` : "at or above the bar", "headline.fieldBar minus headline.judgeAcc, in points"],
  LEARNER_JUDGE_VS_PAPER: [isNum(headline.judgeAcc) ? (Math.abs(headline.judgeAcc - paper) < 0.01 ? "on par with it (a different test set)" : headline.judgeAcc > paper ? "above" : "below") : PENDING, "headline.judgeAcc against headline.paperBaseline"],
  LEARNER_FALSE_ALARM: [pct(judgeTest?.falseAlarmRate), "kid-model.json judge.test.falseAlarmRate (else learner-judge.json metrics.test)"],
  LEARNER_MISREADS_CAUGHT: [pct(judgeTest?.misreadCaught), "kid-model.json judge.test.misreadCaught"],
  LEARNER_GUARD_CATCH: [pct(bench.guard?.redTeam?.rate), "wispr-bench.json guard.redTeam.rate"],
  LEARNER_GUARD_FALSE_ALARM: [pct(bench.guard?.clean?.rate), "wispr-bench.json guard.clean.rate"],
  LEARNER_H1: [held("H1"), "kid-model.json hypotheses H1.held"],
  LEARNER_H2: [held("H2"), "kid-model.json hypotheses H2.held"],
  LEARNER_H3: [held("H3"), "kid-model.json hypotheses H3.held"],
  LEARNER_H4: [held("H4"), "kid-model.json hypotheses H4.held"],
  LEARNER_H5: [held("H5"), "kid-model.json hypotheses H5.held"],
  LEARNER_HYPOTHESES: [hypothesesSummary(), "kid-model.json hypotheses H1 to H5, one sentence"],
  LEARNER_MODEL_BASE: [kid.base ?? PENDING, "kid-model.json base"],
  LEARNER_ONDEVICE_MS: [ms(kid.onDevice?.latencyMs?.median), "kid-model.json onDevice.latencyMs.median"],
  LEARNER_ENGINE_CHILDREN: [count(engine.children), "learner-engine.json children"],
  LEARNER_ENGINE_WORDS: [count(engine.wordsChecked), "learner-engine.json wordsChecked"],
  LEARNER_ENGINE_CAUGHT: [count(engine.mistakesCaught), "learner-engine.json mistakesCaught"],
  LEARNER_ENGINE_HIDDEN: [count(engine.hiddenByDictation), "learner-engine.json hiddenByDictation"],
};
for (const [key, [value]] of Object.entries(LEARNER_KEYS)) numbers[key] = String(value);

const body = JSON.stringify(numbers, null, 2) + "\n";
if (readFileSync(NUMBERS, "utf8") !== body) {
  if (CHECK) stale.push("docs/deck/numbers.json (a derived number differs)");
  else writeFileSync(NUMBERS, body);
}

// the README markers
let filled = 0;
for (const rel of FILES) {
  const p = join(ROOT, rel);
  const before = readFileSync(p, "utf8");
  const after = before.replace(/<!--n:([A-Z0-9_]+)-->([\s\S]*?)<!--\/n-->/g, (_, key) => {
    if (!(key in numbers)) throw new Error(`${rel} uses <!--n:${key}-->, which is not in docs/deck/numbers.json`);
    filled++;
    return `<!--n:${key}-->${numbers[key]}<!--/n-->`;
  });
  if (after !== before) {
    if (CHECK) stale.push(rel);
    else writeFileSync(p, after);
  }
}

console.log(`${CHECK ? "checked" : "filled"} ${filled} number markers in ${FILES.join(", ")}; ${Object.keys(numbers).length} numbers in docs/deck/numbers.json`);
const pendingLearner = Object.entries(LEARNER_KEYS).filter(([, [v]]) => v === PENDING || v === SAMPLE_PENDING).map(([k]) => k);
console.log(`learner numbers: ${Object.keys(LEARNER_KEYS).length - pendingLearner.length} of ${Object.keys(LEARNER_KEYS).length} measured (bench status: ${bench.status ?? "no file"})${pendingLearner.length ? `; not run: ${pendingLearner.join(", ")}` : ""}`);
for (const s of stale) console.log(`stale: ${s}`);
if (CHECK && stale.length) process.exit(1);
