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
// Where each sourced number comes from: docs/deck/numbers.md.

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
for (const s of stale) console.log(`stale: ${s}`);
if (CHECK && stale.length) process.exit(1);
