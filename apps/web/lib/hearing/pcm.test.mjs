// The shadow recording's pure parts on synthetic PCM, no browser. Run from the repo root:
//   node --test apps/web/lib/hearing/pcm.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

const { PcmRing, Downsampler, trimSpeech, encodeWav, RATE } = await import("./pcm.ts");

/** Quiet room noise, or a 220 Hz "voice" at -12 dBFS. */
function signal(parts) {
  const out = [];
  let seed = 7;
  const noise = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31 - 0.5) * 0.002;
  for (const [kind, sec] of parts) {
    const n = Math.round(sec * RATE);
    for (let k = 0; k < n; k++) out.push(kind === "voice" ? 0.25 * Math.sin((2 * Math.PI * 220 * k) / RATE) + noise() : noise());
  }
  return Float32Array.from(out);
}

test("trim: leading and trailing silence go, a long pause is cut to 200 ms, a short gap stays; speech seconds counted", () => {
  const pcm = signal([["quiet", 1], ["voice", 0.8], ["quiet", 1.5], ["voice", 0.5], ["quiet", 0.2], ["voice", 0.3], ["quiet", 1]]);
  const t = trimSpeech(pcm);
  assert.ok(Math.abs(t.audioSec - 5.3) < 0.01);
  assert.ok(Math.abs(t.speechSec - 1.6) < 0.06, `speech ${t.speechSec}`);
  const sec = t.pcm.length / RATE;
  // 0.8 + 0.2 (pause cut) + 0.5 + 0.2 (short gap kept) + 0.3 + 2 x 0.1 padding = 2.2 s
  assert.ok(Math.abs(sec - 2.2) < 0.08, `trimmed to ${sec.toFixed(3)} s`);
});

test("trim: silence only, and a tap under 0.3 s of speech, give (almost) nothing", () => {
  assert.equal(trimSpeech(signal([["quiet", 3]])).speechSec, 0);
  assert.equal(trimSpeech(signal([["quiet", 3]])).pcm.length, 0);
  assert.ok(trimSpeech(signal([["quiet", 1], ["voice", 0.12], ["quiet", 1]])).speechSec < 0.3);
  assert.equal(trimSpeech(new Float32Array(10)).pcm.length, 0);
});

test("the ring keeps the last 20 s and slices by the page clock", () => {
  const ring = new PcmRing(2); // 2 s for the test
  const chunk = (v, n) => new Float32Array(n).fill(v);
  ring.push(chunk(0.1, RATE), 1000); // 0..1 s of the page clock
  ring.push(chunk(0.2, RATE), 2000);
  ring.push(chunk(0.3, RATE), 3000); // the first second is gone
  const a = ring.slice(2000, 3000);
  assert.equal(a.length, RATE);
  assert.ok(a.every((x) => Math.abs(x - 0.3) < 1e-6));
  const b = ring.slice(0, 3000);
  assert.equal(b.length, 2 * RATE, "clipped to what it still holds");
  assert.ok(Math.abs(b[0] - 0.2) < 1e-6);
  assert.equal(ring.slice(3000, 2000).length, 0);
  assert.equal(new PcmRing(1).slice(0, 10).length, 0, "empty ring");
});

test("downsampling 48 kHz and 44.1 kHz to 16 kHz keeps the length and the level", () => {
  for (const rate of [48000, 44100]) {
    const d = new Downsampler(rate);
    let n = 0;
    let sum = 0;
    for (let c = 0; c < 10; c++) {
      const out = d.push(new Float32Array(rate / 10).fill(0.5));
      n += out.length;
      for (const x of out) sum += x;
    }
    assert.ok(Math.abs(n - RATE) <= 2, `${rate}: ${n} samples`);
    assert.ok(Math.abs(sum / n - 0.5) < 1e-6);
  }
});

test("WAV: a 44-byte header, 16 kHz mono 16-bit, clipped samples", () => {
  const w = encodeWav(Float32Array.from([0, 1, -1, 2]));
  const v = new DataView(w.buffer);
  assert.equal(w.length, 44 + 8);
  assert.equal(String.fromCharCode(...w.slice(0, 4)), "RIFF");
  assert.equal(String.fromCharCode(...w.slice(8, 12)), "WAVE");
  assert.equal(v.getUint16(22, true), 1);
  assert.equal(v.getUint32(24, true), 16000);
  assert.equal(v.getUint16(34, true), 16);
  assert.deepEqual([v.getInt16(44, true), v.getInt16(46, true), v.getInt16(48, true), v.getInt16(50, true)], [0, 32767, -32768, 32767]);
});
