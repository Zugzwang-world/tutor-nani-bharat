#!/usr/bin/env node
// Writes the two Wispr Flow import files from content/, so they stay in step with the app.
//
//   node scripts/wispr/export.mjs                  writes docs/wispr/dictionary.csv and docs/wispr/snippets.json
//   node scripts/wispr/export.mjs --check          writes nothing; exits 1 if the files are stale or the kid-word snapshot has drifted
//   node scripts/wispr/export.mjs --hindi-only     dictionary without the English bridge words (use if the voice test shows Flow
//                                                  snapping a child's mispronounced word onto one of them)
//
// Sources (never edit the two outputs by hand):
//   content/kid-words.json      names, Hindi words, their Roman spellings, the snippet cues
//   content/seed.json           today's bridge words: the planner file, "## Today", the "- Bridge words:" line
//   content/demo.config.json    the idea bubbles, which become the snippets
//
// Flow's import formats (docs.wisprflow.ai bulk import, fetched 29 Nov 2026):
//   Dictionary: .csv, NO header row, one column for a word or two columns `misspelling,correction`; first field at most 60
//               characters, correction at most 4,000; at most 1,000 entries and 3 MB; a field with a comma goes in double quotes.
//   Snippets:   a JSON array of {"name","text"}; name at most 60 characters, text at most 4,000; same 3 MB and 1,000 caps.
// Plain Node, no packages.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = new Set(process.argv.slice(2));
const CHECK = args.has("--check");
const HINDI_ONLY = args.has("--hindi-only");

const read = (p) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));
const kid = read("content/kid-words.json");
const seed = read("content/seed.json");
const config = read("content/demo.config.json");

const problems = [];
const warn = (m) => problems.push(m);

// ---- today's bridge words, from the seed's planner (the highest version of the planner file)
function bridgeFromSeed() {
  const planners = seed.files.filter((f) => f.name === "planner");
  const planner = planners.sort((a, b) => b.version - a.version)[0];
  if (!planner) throw new Error("content/seed.json has no planner file");
  const line = planner.content.split("\n").find((l) => /^-\s*Bridge words:/i.test(l));
  if (!line) throw new Error("the planner has no '- Bridge words:' line");
  return line
    .replace(/^-\s*Bridge words:\s*/i, "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((item) => {
      const m = item.match(/^(.+?)\s*(?:\((.+)\))?$/);
      return { english: m[1].trim(), hindi: m[2] ? m[2].trim() : undefined };
    });
}

const seedBridge = bridgeFromSeed();
const snapshot = kid.bridge.words;
const same = (a, b) => a.length === b.length && a.every((w, i) => w.english === b[i].english && (w.hindi ?? "") === (b[i].hindi ?? ""));
if (!same(seedBridge, snapshot)) {
  warn(
    `the bridge snapshot in content/kid-words.json differs from the seed's planner.\n  seed:     ${seedBridge.map((w) => w.english + (w.hindi ? ` (${w.hindi})` : "")).join(", ")}\n  snapshot: ${snapshot.map((w) => w.english + (w.hindi ? ` (${w.hindi})` : "")).join(", ")}\n  The export uses the seed's list; update the snapshot to match.`,
  );
}

// ---- the dictionary
const rows = []; // {kind: "word" | "pair", a, b?}
const seen = new Set();
const addWord = (w) => {
  const key = w.toLowerCase();
  if (!w || seen.has(key)) return;
  seen.add(key);
  rows.push({ kind: "word", a: w });
};

const variantsOf = new Map(); // correct word (lowercase) -> {correct, variants: []}
const addVariants = (correct, variants = []) => {
  const k = correct.toLowerCase();
  const e = variantsOf.get(k) ?? { correct, variants: [] };
  for (const v of variants) if (!e.variants.some((x) => x.toLowerCase() === v.toLowerCase())) e.variants.push(v);
  variantsOf.set(k, e);
};

for (const n of kid.names) {
  addWord(n.word);
  addVariants(n.word, n.variants);
}
for (const h of kid.hindi) {
  addWord(h.word);
  addVariants(h.word, h.variants);
}
for (const b of seedBridge) {
  if (b.hindi) addWord(b.hindi);
  if (!HINDI_ONLY) addWord(b.english);
}

// the guard: a variant must never be a common English word, and never turn into an English bridge word
const never = new Set(kid.neverVariant.map((s) => s.toLowerCase()));
const englishBridge = new Set(seedBridge.map((b) => b.english.toLowerCase()));
const correctWords = new Set([...kid.names.map((n) => n.word), ...kid.hindi.map((h) => h.word)].map((s) => s.toLowerCase()));
for (const { correct, variants } of variantsOf.values()) {
  if (englishBridge.has(correct.toLowerCase())) throw new Error(`"${correct}" is an English bridge word: no variants may point at it`);
  for (const v of variants) {
    if (never.has(v.toLowerCase())) throw new Error(`variant "${v}" (for ${correct}) is on the neverVariant list`);
    if (englishBridge.has(v.toLowerCase())) throw new Error(`variant "${v}" is an English bridge word`);
    if (v.toLowerCase() === correct.toLowerCase()) throw new Error(`variant "${v}" equals its own correct word`);
    if (correctWords.has(v.toLowerCase()) && v.toLowerCase() !== correct.toLowerCase())
      throw new Error(`variant "${v}" (for ${correct}) is itself a word in the list`);
    rows.push({ kind: "pair", a: v, b: correct });
  }
}

const csvField = (s) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const csv = rows.map((r) => (r.kind === "word" ? csvField(r.a) : `${csvField(r.a)},${csvField(r.b)}`)).join("\n") + "\n";

if (rows.length > 1000) throw new Error(`dictionary has ${rows.length} rows; Flow takes 1,000 per import`);
if (Buffer.byteLength(csv) >= 3 * 1024 * 1024) throw new Error("dictionary is 3 MB or more");
for (const r of rows) if (r.a.length > 60 || (r.b && r.b.length > 4000)) throw new Error(`row too long: ${r.a}`);

// ---- the snippets: the idea bubbles, each with a short cue that starts with the word "note"
const cues = kid.snippetCues.byBubbleId;
const prefix = kid.snippetCues.prefix;
const snippets = [];
const names = new Set();
for (const b of config.bubbles) {
  const cue = cues[b.id];
  if (!cue) {
    warn(`bubble "${b.id}" has no snippet cue in content/kid-words.json (snippetCues.byBubbleId)`);
    continue;
  }
  const name = `${prefix} ${cue}`.trim();
  if (names.has(name.toLowerCase())) throw new Error(`two snippets share the cue "${name}"`);
  names.add(name.toLowerCase());
  if (name.length > 60) throw new Error(`snippet name over 60 characters: ${name}`);
  if (b.line.length > 4000) throw new Error(`snippet text over 4,000 characters: ${b.id}`);
  snippets.push({ name, text: b.line });
}
for (const id of Object.keys(cues)) if (!config.bubbles.some((b) => b.id === id)) warn(`snippet cue "${id}" matches no bubble in content/demo.config.json`);
const snippetsJson = JSON.stringify(snippets, null, 2) + "\n";

// ---- write or check
const out = {
  "docs/wispr/dictionary.csv": csv,
  "docs/wispr/snippets.json": snippetsJson,
};

let stale = false;
for (const [rel, body] of Object.entries(out)) {
  const p = join(ROOT, rel);
  if (CHECK) {
    const now = existsSync(p) ? readFileSync(p, "utf8") : null;
    if (now !== body) {
      stale = true;
      console.log(`stale: ${rel}`);
    }
  } else {
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, body);
  }
}

const words = rows.filter((r) => r.kind === "word").length;
const pairs = rows.filter((r) => r.kind === "pair").length;
console.log(
  `${CHECK ? "checked" : "wrote"} docs/wispr/dictionary.csv (${rows.length} rows: ${words} words, ${pairs} variant pairs${HINDI_ONLY ? ", Hindi and names only" : ""}, ${Buffer.byteLength(csv)} bytes) and docs/wispr/snippets.json (${snippets.length} snippets)`,
);
for (const p of problems) console.log(`warning: ${p}`);
if (CHECK && (stale || problems.length)) process.exit(1);
