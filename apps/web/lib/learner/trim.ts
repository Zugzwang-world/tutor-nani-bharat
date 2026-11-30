// Silence trim before speech-to-text (TN-03 5.1): leading and trailing silence off, long pauses cut short, for a 16-bit
// PCM WAV. It also measures the seconds of detected speech, which Kid Guard's words-per-second check needs (an energy
// measure, never the speech-to-text's own timings). Anything that is not a PCM WAV passes through untouched. Pure.

export interface Trimmed {
  bytes: Uint8Array; // the trimmed WAV (or the input, untouched)
  audioSec: number | null; // the untrimmed length (null: not a WAV we can read)
  speechSec: number | null; // seconds of frames above the speech threshold
  trimmed: boolean;
}

const FRAME_SEC = 0.02;
const PAD_SEC = 0.1; // kept before the first and after the last speech frame
const PAUSE_MAX_SEC = 0.5; // a pause longer than this ...
const PAUSE_KEEP_SEC = 0.25; // ... is cut to this

interface Wav {
  rate: number;
  channels: number;
  dataStart: number;
  dataLen: number;
}

function parseWav(b: Uint8Array): Wav | null {
  if (b.length < 44) return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const tag = (o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;
  let o = 12;
  let fmt: { format: number; channels: number; rate: number; bits: number } | null = null;
  while (o + 8 <= b.length) {
    const id = tag(o);
    const size = dv.getUint32(o + 4, true);
    if (id === "fmt ") fmt = { format: dv.getUint16(o + 8, true), channels: dv.getUint16(o + 10, true), rate: dv.getUint32(o + 12, true), bits: dv.getUint16(o + 22, true) };
    if (id === "data") {
      if (!fmt || fmt.format !== 1 || fmt.bits !== 16) return null;
      return { rate: fmt.rate, channels: fmt.channels, dataStart: o + 8, dataLen: Math.min(size, b.length - o - 8) };
    }
    o += 8 + size + (size % 2);
  }
  return null;
}

function wavBytes(pcm: Int16Array, rate: number, channels: number): Uint8Array {
  const out = new Uint8Array(44 + pcm.length * 2);
  const dv = new DataView(out.buffer);
  const w = (o: number, s: string) => [...s].forEach((c, i) => (out[o + i] = c.charCodeAt(0)));
  w(0, "RIFF");
  dv.setUint32(4, 36 + pcm.length * 2, true);
  w(8, "WAVE");
  w(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, channels, true);
  dv.setUint32(24, rate, true);
  dv.setUint32(28, rate * channels * 2, true);
  dv.setUint16(32, channels * 2, true);
  dv.setUint16(34, 16, true);
  w(36, "data");
  dv.setUint32(40, pcm.length * 2, true);
  new Int16Array(out.buffer, 44).set(pcm);
  return out;
}

export function trimSilence(input: Uint8Array): Trimmed {
  const wav = parseWav(input);
  if (!wav) return { bytes: input, audioSec: null, speechSec: null, trimmed: false };
  const n = Math.floor(wav.dataLen / 2);
  const all = new Int16Array(n);
  const dv = new DataView(input.buffer, input.byteOffset + wav.dataStart, n * 2);
  for (let i = 0; i < n; i++) all[i] = dv.getInt16(i * 2, true);
  const frameN = Math.max(1, Math.round(wav.rate * FRAME_SEC)) * wav.channels;
  const frames = Math.floor(n / frameN);
  const audioSec = n / wav.channels / wav.rate;
  if (frames < 3) return { bytes: input, audioSec, speechSec: audioSec, trimmed: false };
  const rms: number[] = [];
  for (let f = 0; f < frames; f++) {
    let s = 0;
    for (let i = f * frameN; i < (f + 1) * frameN; i++) s += all[i] * all[i];
    rms.push(Math.sqrt(s / frameN));
  }
  const sorted = [...rms].sort((a, b) => a - b);
  const floor = sorted[Math.floor(frames * 0.1)];
  const peak = sorted[frames - 1];
  const thr = Math.max(floor * 3, peak * 0.1, 200);
  const speech = rms.map((r) => r > thr);
  const speechFrames = speech.filter(Boolean).length;
  const speechSec = speechFrames * FRAME_SEC;
  if (!speechFrames) return { bytes: input, audioSec, speechSec: 0, trimmed: false };
  const first = speech.indexOf(true);
  const last = speech.lastIndexOf(true);
  const pad = Math.round(PAD_SEC / FRAME_SEC);
  const pauseMax = Math.round(PAUSE_MAX_SEC / FRAME_SEC);
  const pauseKeep = Math.round(PAUSE_KEEP_SEC / FRAME_SEC);
  const keep: number[] = [];
  for (let f = Math.max(0, first - pad); f <= Math.min(frames - 1, last + pad); f++) keep.push(f);
  // a pause of up to PAUSE_MAX stays whole; a longer one keeps only its first PAUSE_KEEP
  const kept: number[] = [];
  for (let i = 0; i < keep.length; ) {
    const f = keep[i];
    if (speech[f] || f < first || f > last) {
      kept.push(f);
      i++;
      continue;
    }
    let j = i;
    while (j < keep.length && !speech[keep[j]] && keep[j] >= first && keep[j] <= last) j++;
    const run = keep.slice(i, j);
    kept.push(...(run.length > pauseMax ? run.slice(0, pauseKeep) : run));
    i = j;
  }
  if (kept.length === frames) return { bytes: input, audioSec, speechSec, trimmed: false };
  const out = new Int16Array(kept.length * frameN);
  kept.forEach((f, k) => out.set(all.subarray(f * frameN, (f + 1) * frameN), k * frameN));
  return { bytes: wavBytes(out, wav.rate, wav.channels), audioSec, speechSec, trimmed: true };
}
