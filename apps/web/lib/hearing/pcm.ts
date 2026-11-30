// Pure PCM helpers for the shadow recording (TN-03, TN-02 5.4): a rolling 16 kHz mono buffer, a box-filter
// downsampler, an energy trim that drops leading and trailing silence and shortens long pauses, and a 16-bit WAV
// encoder. No browser APIs, so the plain-Node test (pcm.test.mjs) loads it as it is. Audio stays in memory only.

export const RATE = 16_000;

/** A ring of the last `seconds` of 16 kHz mono samples, with the page clock (performance.now()) of the newest one. */
export class PcmRing {
  readonly size: number;
  private buf: Float32Array;
  private written = 0; // samples ever written
  private lastAt = -Infinity; // performance.now() when the newest sample was written

  constructor(seconds = 20) {
    this.size = Math.round(seconds * RATE);
    this.buf = new Float32Array(this.size);
  }

  /** Append samples that end at `at` (ms, the page clock). */
  push(samples: Float32Array, at: number): void {
    const n = samples.length;
    if (!n) return;
    if (n >= this.size) {
      this.buf.set(samples.subarray(n - this.size));
      this.written += n;
      this.lastAt = at;
      return;
    }
    const start = this.written % this.size;
    const first = Math.min(n, this.size - start);
    this.buf.set(samples.subarray(0, first), start);
    if (first < n) this.buf.set(samples.subarray(first), 0);
    this.written += n;
    this.lastAt = at;
  }

  /** The newest sample's time (ms), or -Infinity before any. */
  get newestAt(): number {
    return this.lastAt;
  }

  /** The samples between two page-clock times (ms), clipped to what the ring still holds. */
  slice(fromMs: number, toMs: number): Float32Array {
    if (!this.written || toMs <= fromMs) return new Float32Array(0);
    const idx = (t: number) => Math.round(this.written - ((this.lastAt - t) * RATE) / 1000);
    const oldest = Math.max(0, this.written - this.size);
    const a = Math.max(oldest, Math.min(this.written, idx(fromMs)));
    const b = Math.max(oldest, Math.min(this.written, idx(toMs)));
    const out = new Float32Array(Math.max(0, b - a));
    for (let k = 0; k < out.length; k++) out[k] = this.buf[(a + k) % this.size];
    return out;
  }
}

/** Downsample a stream to 16 kHz by averaging each output sample's span of input (a box filter). Keeps state across chunks. */
export class Downsampler {
  private ratio: number;
  private acc = 0;
  private count = 0;
  private pos = 0; // input samples into the current output sample's span

  constructor(fromRate: number) {
    this.ratio = fromRate / RATE;
  }

  push(input: Float32Array): Float32Array {
    if (this.ratio === 1) return input.slice();
    const out: number[] = [];
    for (let k = 0; k < input.length; k++) {
      this.acc += input[k];
      this.count++;
      this.pos += 1;
      if (this.pos >= this.ratio) {
        out.push(this.acc / this.count);
        this.acc = 0;
        this.count = 0;
        this.pos -= this.ratio;
      }
    }
    return Float32Array.from(out);
  }
}

export interface Trimmed {
  pcm: Float32Array;
  /** Seconds of frames above the speech threshold. */
  speechSec: number;
  /** Seconds of the window before trimming. */
  audioSec: number;
}

const FRAME = 320; // 20 ms at 16 kHz
const MIN_DBFS = -50; // nothing quieter is ever speech
const PAD_FRAMES = 5; // 100 ms kept around speech
const MERGE_FRAMES = 15; // a gap under 300 ms is part of the word
const PAUSE_KEEP_FRAMES = 10; // a longer pause is cut down to 200 ms

/**
 * Trim leading and trailing silence and cut long pauses (TN-03 5.1: the long pauses made Scribe hallucinate). A frame
 * is speech when its RMS is above both -50 dBFS and 3 times the window's noise floor (its 20th-percentile frame).
 */
export function trimSpeech(pcm: Float32Array): Trimmed {
  const audioSec = pcm.length / RATE;
  const nf = Math.floor(pcm.length / FRAME);
  if (!nf) return { pcm: new Float32Array(0), speechSec: 0, audioSec };
  const rms = new Float32Array(nf);
  for (let f = 0; f < nf; f++) {
    let s = 0;
    for (let k = f * FRAME; k < (f + 1) * FRAME; k++) s += pcm[k] * pcm[k];
    rms[f] = Math.sqrt(s / FRAME);
  }
  const sorted = Float32Array.from(rms).sort();
  const floor = sorted[Math.floor(nf * 0.2)];
  const thr = Math.max(10 ** (MIN_DBFS / 20), floor * 3);
  const speech = Array.from(rms, (r) => r > thr);
  const speechFrames = speech.filter(Boolean).length;
  if (!speechFrames) return { pcm: new Float32Array(0), speechSec: 0, audioSec };
  // Speech runs, with short gaps merged.
  const runs: [number, number][] = [];
  for (let f = 0; f < nf; f++) {
    if (!speech[f]) continue;
    const last = runs[runs.length - 1];
    if (last && f - last[1] <= MERGE_FRAMES) last[1] = f + 1;
    else runs.push([f, f + 1]);
  }
  // Keep each run padded; between runs keep at most PAUSE_KEEP_FRAMES of the pause.
  const parts: Float32Array[] = [];
  for (let r = 0; r < runs.length; r++) {
    const [a, b] = runs[r];
    const prevEnd = r > 0 ? runs[r - 1][1] : -Infinity;
    const gap = a - prevEnd;
    const lead = r === 0 ? PAD_FRAMES : Math.min(Math.floor(gap / 2), PAUSE_KEEP_FRAMES / 2);
    const nextStart = r < runs.length - 1 ? runs[r + 1][0] : Infinity;
    const tail = r === runs.length - 1 ? PAD_FRAMES : Math.min(Math.floor((nextStart - b) / 2), PAUSE_KEEP_FRAMES / 2);
    const from = Math.max(0, (a - lead) * FRAME);
    const to = Math.min(pcm.length, (b + tail) * FRAME);
    parts.push(pcm.subarray(from, to));
  }
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Float32Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return { pcm: out, speechSec: (speechFrames * FRAME) / RATE, audioSec };
}

/** A 16-bit PCM mono WAV at `rate`. */
export function encodeWav(pcm: Float32Array, rate = RATE): Uint8Array {
  const bytes = new Uint8Array(44 + pcm.length * 2);
  const v = new DataView(bytes.buffer);
  const str = (o: number, s: string) => {
    for (let k = 0; k < s.length; k++) v.setUint8(o + k, s.charCodeAt(k));
  };
  str(0, "RIFF");
  v.setUint32(4, 36 + pcm.length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, pcm.length * 2, true);
  for (let k = 0; k < pcm.length; k++) {
    const x = Math.max(-1, Math.min(1, pcm[k]));
    v.setInt16(44 + k * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return bytes;
}
