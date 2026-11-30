// The cloud judge's feature rows for training, computed by apps/web/lib/learner/features.ts itself (the one copy the
// live route uses), so training and serving cannot drift. Reads the manifest and the Scribe outputs, writes one JSON line
// per clip with its row, its label and the dictation shortcut ("Scribe's text equals the prompt", with and without the
// keyterm). Run from the repo root:
//   node scripts/learner/cloud_features.mjs [--data $DATA] [--out $DATA/runs/cloud-features.jsonl]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx);
    } catch (e) {
      if (/^\.{1,2}\//.test(spec) && !/\.[a-z]+$/.test(spec)) return next(`${spec}.ts`, ctx);
      throw e;
    }
  },
  load(url, ctx, next) {
    if (!url.endsWith(".json")) return next(url, ctx);
    return { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")};`, shortCircuit: true };
  },
});

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const F = await import(`${REPO}/apps/web/lib/learner/features.ts`);
const N = await import(`${REPO}/apps/web/lib/learner/normalize.ts`);

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const DATA = arg("--data", process.env.DATA ?? `${process.env.HOME}/code/tutor-nani-bharat-data`);
const OUT = arg("--out", `${DATA}/runs/cloud-features.jsonl`);

function csvRows(text) {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const parse = (l) => {
    const out = [];
    let cur = "";
    let q = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (q) {
        if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === ",") { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  };
  const head = parse(lines[0]);
  return lines.slice(1).map((l) => Object.fromEntries(parse(l).map((v, i) => [head[i], v])));
}
const jsonl = (p) => (existsSync(p) ? readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);

const clips = new Map(csvRows(readFileSync(`${DATA}/manifest/clips.csv`, "utf8")).map((r) => [r.clip_id, r]));
const plain = new Map(jsonl(`${DATA}/runs/scribe.jsonl`).map((r) => [r.clip_id, r]));
const kt = new Map(jsonl(`${DATA}/runs/scribe-keyterm.jsonl`).map((r) => [r.clip_id, r]));

const out = [];
for (const [id, s] of plain) {
  const c = clips.get(id);
  if (!c) continue;
  const x = { verbatim: s.text, target: c.que_text, item: c.item, lang: c.lang, durationSec: Number(c.duration) || null };
  const k = kt.get(id);
  out.push({
    clip_id: id,
    child: c.child,
    class: Number(c.class),
    split: c.split,
    item: c.item,
    lang: c.lang,
    prompt_heldout: c.prompt_heldout === "1",
    is_correct: c.is_correct === "1" ? 1 : 0,
    row: F.featureRow(x),
    exact_plain: N.match(F.stripTags(s.text), c.que_text, c.item, c.lang) ? 1 : 0,
    exact_keyterm: k ? (N.match(F.stripTags(k.text), c.que_text, c.item, c.lang) ? 1 : 0) : null,
  });
}
writeFileSync(OUT, out.map((r) => JSON.stringify(r)).join("\n") + "\n");
const by = {};
for (const r of out) by[r.split] = (by[r.split] ?? 0) + 1;
console.log(`cloud features: ${out.length} rows (${JSON.stringify(by)}), ${F.FEATURES.length} features -> ${OUT}`);
console.log(JSON.stringify({ features: F.FEATURES }));
