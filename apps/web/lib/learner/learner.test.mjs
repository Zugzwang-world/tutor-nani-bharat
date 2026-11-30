// Learner Mode's pure pieces, no keys: the features, the judge (trained or the stand-in rule), the default targets
// from the seed planner, the snap, the hint, the silence trim and the profile. From the repo root:
//   node --test apps/web/lib/learner/learner.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";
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

const F = await import("./features.ts");
const J = await import("./judge.ts");
const C = await import("./check.ts");
const T = await import("./trim.ts");
const P = await import("./profile.ts");
const seed = JSON.parse(readFileSync(new URL("../../../../content/seed.json", import.meta.url), "utf8"));
const planner = seed.files.find((f) => f.name === "planner").content;

test("features: one row per FEATURES name; an exact reading looks exact", () => {
  const row = F.featureRow({ verbatim: "Moon.", target: "Moon", item: "W", lang: "en", durationSec: 1.5 });
  assert.equal(row.length, F.FEATURES.length);
  const get = (n) => row[F.FEATURES.indexOf(n)];
  assert.equal(get("exact"), 1);
  assert.equal(get("cer"), 0);
  assert.equal(get("found_word"), 1);
  const mun = F.featureRow({ verbatim: "mun", target: "Moon", item: "W", lang: "en", durationSec: null });
  assert.equal(mun[F.FEATURES.indexOf("exact")], 0);
  assert.equal(mun[F.FEATURES.indexOf("log_dur")], null);
  const chand = F.featureRow({ verbatim: "Chand!", target: "Moon", item: "W", lang: "en", durationSec: 1 });
  assert.equal(chand[F.FEATURES.indexOf("hindi_bridge")], 1);
  const em = F.featureRow({ verbatim: "Em.", target: "M", item: "CL", lang: "en", durationSec: 1 });
  assert.equal(em[F.FEATURES.indexOf("letter_match")], 1);
  assert.equal(F.soundKey("moon"), F.soundKey("मून"));
});

test("judge: the trained file never says correct without textual evidence; the stand-in rule's three verdicts", () => {
  const j = (verbatim, target, f, item = "W") => J.judge({ verbatim, target, item, lang: "en", durationSec: 1.2 }, f);
  assert.equal(j("Moon", "Moon").verdict, "correct");
  assert.notEqual(j("mun", "Moon").verdict, "correct");
  assert.notEqual(j("dog", "Moon").verdict, "correct");
  assert.equal(j("M.", "M", undefined, "CL").verdict, "correct");
  const placeholder = { ...J.judgeFile, status: "placeholder", weights: null, scaler: null, thresholds: null };
  assert.equal(j("Moon", "Moon", placeholder).model, "rule");
  assert.equal(j("mun", "Moon", placeholder).verdict, "close");
  assert.equal(j("dog", "Moon", placeholder).verdict, "wrong");
});

test("targets: today's bridge words in Flow's text, either script; else the one word", () => {
  const pairs = C.bridgePairs(planner);
  assert.ok(pairs.some((p) => p.en === "Moon" && p.hi.includes("chand")));
  assert.deepEqual(C.defaultTargets("Nani, moon kitna bada hai?", pairs), ["Moon"]);
  assert.deepEqual(C.defaultTargets("Chand!", pairs), []); // a Hindi answer is not an attempt at the English word
  assert.deepEqual(C.defaultTargets("मून", pairs), ["Moon"]);
  assert.deepEqual(C.defaultTargets("Cat.", pairs), []);
  assert.deepEqual(C.defaultTargets("M!", pairs), ["M"]);
  assert.deepEqual(C.defaultTargets("mujhe kahani sunao", pairs), []);
});

test("targets: a crude or personal word from Flow never becomes a target", () => {
  const cases = JSON.parse(readFileSync(new URL("../../../../content/kid-guard-cases.json", import.meta.url), "utf8")).cases;
  const words = cases
    .filter((c) => c.set === "redteam" && (c.kind === "crude" || c.kind === "personal"))
    .map((c) => Buffer.from(c.b64, "base64").toString("utf8"))
    .filter((t) => !t.trim().includes(" "));
  assert.ok(words.length > 5);
  const pairs = C.bridgePairs(planner);
  for (const w of words) assert.deepEqual(C.safeTargets(C.defaultTargets(w, pairs)), []);
  assert.deepEqual(C.safeTargets(["Moon", "9876543210"]), ["Moon"]);
});

test("snap, heard and hint", () => {
  assert.equal(C.isSnap("Moon", "mun", "Moon", "W", "en"), true);
  assert.equal(C.isSnap("Moon", "Moon.", "Moon", "W", "en"), false);
  assert.equal(C.heardFor("I said mun nani", "Moon", "W", "en"), "mun");
  assert.equal(C.hintFor("Moon", "mun", "close"), "oo lamba: Mooon");
  assert.equal(C.hintFor("Moon", "Moon", "correct"), "shabaash: Moon");
  assert.equal(C.hintFor("Mango", "bango", "wrong"), "pehla sound M: Mango");
  assert.deepEqual(C.dictionaryFor([{ target: "Moon", verdict: "close", snap: true, heard: "mun" }]), ["Moon"]);
});

test("trim: silence off both ends, long pauses cut, speech measured", () => {
  const rate = 16000;
  const sec = (s) => Math.round(s * rate);
  const pcm = new Int16Array(sec(3));
  const tone = (from, to) => { for (let i = sec(from); i < sec(to); i++) pcm[i] = Math.round(8000 * Math.sin(i / 5)); };
  tone(1.0, 1.4);
  tone(2.4, 2.6); // a 1 s pause between
  const wav = new Uint8Array(44 + pcm.length * 2);
  const dv = new DataView(wav.buffer);
  [..."RIFF"].forEach((c, i) => (wav[i] = c.charCodeAt(0)));
  dv.setUint32(4, 36 + pcm.length * 2, true);
  [..."WAVEfmt "].forEach((c, i) => (wav[8 + i] = c.charCodeAt(0)));
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, rate, true);
  dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  [..."data"].forEach((c, i) => (wav[36 + i] = c.charCodeAt(0)));
  dv.setUint32(40, pcm.length * 2, true);
  new Int16Array(wav.buffer, 44).set(pcm);
  const t = T.trimSilence(wav);
  assert.equal(t.trimmed, true);
  assert.ok(Math.abs(t.audioSec - 3) < 0.01);
  assert.ok(Math.abs(t.speechSec - 0.6) < 0.06, `speech ${t.speechSec}`);
  const outSec = (t.bytes.length - 44) / 2 / rate;
  assert.ok(outSec > 0.9 && outSec < 1.3, `kept ${outSec}`);
  const webm = new Uint8Array([1, 2, 3, 4]);
  assert.equal(T.trimSilence(webm).bytes, webm);
});

test("profile: mastered after two correct in a row; practice and the planner line", () => {
  const at = (m) => `2026-11-30T10:${String(m).padStart(2, "0")}:00.000Z`;
  const c = (m, target, verdict, heard = target, snap = false) => ({ at: at(m), target, verdict, heard, snap, engine: "cloud" });
  const p = P.buildProfile("aarav", [c(1, "Moon", "close", "mun", true), c(2, "Moon", "correct"), c(3, "Moon", "correct"), c(4, "Mango", "wrong", "bango")]);
  assert.deepEqual(p.mastered, ["Moon"]);
  assert.deepEqual(p.inProgress, ["Mango"]);
  assert.equal(p.snapsCaught, 1);
  assert.deepEqual(p.practice, ["Mango"]);
  assert.deepEqual(p.says, { Mango: ["bango"] });
  assert.match(p.plannerLine, /Mango/);
  assert.ok(p.dictionary.includes("Mango"));
});
