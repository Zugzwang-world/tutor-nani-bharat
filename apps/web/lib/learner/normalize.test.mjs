// The shared normalisation cases on the TypeScript twin. From the repo root:
//   node apps/web/lib/learner/normalize.test.mjs [path/to/learner-normalize-cases.json]
// Node 24 strips the types itself. Exit 1 on any failure.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const casesPath = process.argv[2] ?? resolve(here, "../../../../content/learner-normalize-cases.json");
const N = await import("./normalize.ts");
const data = JSON.parse(readFileSync(casesPath, "utf8"));

const run = (c) => {
  switch (c.fn) {
    case "norm_text": return N.normText(c.in, c.lang);
    case "letter_of": return N.letterOf(c.in);
    case "to_roman": return N.toRoman(c.in);
    case "script_of": return N.scriptOf(c.in);
    case "match": return N.match(c.output, c.target, c.item, c.lang);
    case "cer": return N.cer(c.output, c.target, c.lang);
    default: throw new Error(`unknown fn ${c.fn}`);
  }
};

let ok = 0;
const byFn = {};
const bad = [];
data.cases.forEach((c, n) => {
  byFn[c.fn] = (byFn[c.fn] ?? 0) + 1;
  let got;
  try {
    got = run(c);
  } catch (e) {
    got = `EXC ${e.message}`;
  }
  const same = c.fn === "cer" && typeof got === "number" ? Math.abs(got - c.out) < 1e-9 : got === c.out;
  if (same) ok++;
  else bad.push([n, c, got]);
});
for (const [n, c, got] of bad) console.log(`FAIL #${n} ${JSON.stringify(c)} -> got ${JSON.stringify(got)}`);
console.log(`normalize cases (ts): ${ok} passed, ${bad.length} failed, ${data.cases.length} total ${JSON.stringify(byFn)}`);
process.exit(bad.length ? 1 : 0);
