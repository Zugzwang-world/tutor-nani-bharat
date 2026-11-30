// Kid Guard's shared cases on the TypeScript twin (the Python twin runs the same file: guard.py --test). From the root:
//   node apps/web/lib/learner/guard.test.mjs
// Inputs and expected texts are base64 in content/kid-guard-cases.json; nothing here prints them. Exit 1 on a failure.
import { readFileSync } from "node:fs";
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

const here = dirname(fileURLToPath(import.meta.url));
const casesPath = process.argv[2] ?? resolve(here, "../../../../content/kid-guard-cases.json");
const G = await import("./guard.ts");
const data = JSON.parse(readFileSync(casesPath, "utf8"));
const unb64 = (s) => Buffer.from(s, "base64").toString("utf8");
const kinds = (flags) => [...new Set(flags.map((f) => f.kind))].sort();

let ok = 0;
const bad = [];
for (const c of data.skeleton ?? []) {
  if (G.fnv64(G.skeleton(unb64(c.b64))) === c.fnv) ok++;
  else bad.push(`skeleton #${c.id}`);
}
for (const c of data.cases) {
  if (c.set === "holdout") continue;
  const r = G.guardText(unb64(c.b64), c.opts ?? {});
  const kOk = JSON.stringify(kinds(r.flags)) === JSON.stringify([...c.flags].sort());
  const tOk = c.safe === undefined || r.text_safe === unb64(c.safe);
  if (kOk && tOk) ok++;
  else bad.push(`${c.set} #${c.id} (${c.kind}): got kinds ${JSON.stringify(kinds(r.flags))} rules ${r.flags.map((f) => f.detail).join(",")}, want ${JSON.stringify(c.flags)}${tOk ? "" : ", text_safe differs"}`);
}
// guard() fails open to the synchronous result without a key, and never throws.
{
  const before = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  const c = data.cases.find((x) => x.set === "clean");
  const r = await G.guard(unb64(c.b64), c.opts ?? {});
  if (JSON.stringify(r) === JSON.stringify(G.guardText(unb64(c.b64), c.opts ?? {}))) ok++;
  else bad.push("guard() without a key differs from guardText");
  const r2 = await G.guard(undefined);
  if (r2 && typeof r2.text_safe === "string") ok++;
  else bad.push("guard(undefined) threw or returned nothing");
  if (before !== undefined) process.env.ANTHROPIC_API_KEY = before;
}
for (const b of bad) console.log("FAIL", b);
console.log(`kid guard cases (ts): ${ok} passed, ${bad.length} failed, ${ok + bad.length} total`);
process.exit(bad.length ? 1 : 0);
