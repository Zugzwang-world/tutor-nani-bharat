// The shadow recording (TN-03, TN-02 5.4): after the setup tap, a short rolling buffer of the mic (16 kHz mono PCM,
// in memory only) so that a Flow dictation can be checked against his voice. Wispr Flow and Chrome share the
// Mac's mic. When a dictation lands, the turn client cuts his line: from the end of Nani's last audio (plus a margin,
// so the cut never holds her voice) or about 12 s back, up to the paste; silence is trimmed and long pauses cut;
// under 0.3 s of speech there is no cut. The WAV goes only to the learner check (lib/learner/client.ts), never stored.
//
// Browser only, and every failure is quiet: no mic, no AudioWorklet, a headless browser: cut() returns null.
import { Downsampler, encodeWav, PcmRing, RATE, trimSpeech } from "./pcm";

/** A Flow line reaches back at most this far before the paste. */
export const LOOKBACK_MS = 12_000;
/** After Nani's audio ends, the room and the speakers still carry her for a moment. */
export const NANI_MARGIN_MS = 300;
/** Less speech than this is no line to check. */
export const MIN_SPEECH_SEC = 0.3;

const WORKLET = `
class ShadowTap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(2048); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      for (let k = 0; k < ch.length; k++) {
        this.buf[this.n++] = ch[k];
        if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice(0)); this.n = 0; }
      }
    }
    return true;
  }
}
registerProcessor("shadow-tap", ShadowTap);
`;

export interface ShadowCut {
  audio: Blob;
  audioSec: number;
  speechSec: number;
}

export class ShadowMic {
  private ring = new PcmRing(20);
  private ctx: AudioContext | null = null;
  private starting: Promise<boolean> | null = null;
  private stream: MediaStream | null = null;
  private nani = false;
  private naniEnd = -Infinity;

  /** The mic buffer is filling. */
  get running(): boolean {
    return !!this.ctx && this.ctx.state === "running" && this.ring.newestAt > performance.now() - 1000;
  }

  /** Start the buffer on the page's open mic stream (after the setup tap). Safe to call again. */
  start(stream: MediaStream): Promise<boolean> {
    if (this.stream === stream && this.starting) return this.starting;
    this.stream = stream;
    this.starting = this.open(stream).catch((e) => {
      console.warn("[shadow] mic buffer not available", e);
      this.close();
      return false;
    });
    return this.starting;
  }

  private async open(stream: MediaStream): Promise<boolean> {
    if (typeof AudioContext === "undefined" || !stream.getAudioTracks().length) return false;
    this.close();
    const ctx = new AudioContext({ latencyHint: "playback" });
    this.ctx = ctx;
    if (ctx.state !== "running") await ctx.resume().catch(() => {});
    const src = ctx.createMediaStreamSource(stream);
    const down = new Downsampler(ctx.sampleRate);
    const onChunk = (x: Float32Array) => this.ring.push(down.push(x), performance.now());
    const mute = ctx.createGain(); // the tap must never reach the speakers
    mute.gain.value = 0;
    mute.connect(ctx.destination);
    if (ctx.audioWorklet) {
      const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
      try {
        await ctx.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      const node = new AudioWorkletNode(ctx, "shadow-tap", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
      node.port.onmessage = (e: MessageEvent<Float32Array>) => onChunk(e.data);
      src.connect(node).connect(mute);
    } else {
      const sp = ctx.createScriptProcessor(4096, 1, 1);
      sp.onaudioprocess = (e) => onChunk(new Float32Array(e.inputBuffer.getChannelData(0)));
      src.connect(sp).connect(mute);
    }
    console.log(`[shadow] mic buffer on (${ctx.sampleRate} Hz to ${RATE} Hz)`);
    return true;
  }

  /** Nani's audio started or stopped (her reply, a reaction, a reminder, a fallback line, a call). */
  naniAudio(on: boolean): void {
    if (this.nani && !on) this.naniEnd = performance.now();
    if (on) this.naniEnd = Infinity;
    this.nani = on;
  }

  /**
   * His line, trimmed, as a 16 kHz mono WAV; null when there is no buffer, no time after Nani, or under 0.3 s of speech.
   * Flow: up to `to` (the paste), from the end of Nani's last audio plus a margin, or LOOKBACK_MS back. The paw:
   * its own window (`from` given), never before Nani stopped.
   */
  cut(w: { source: string; to: number; from?: number }): ShadowCut | null {
    if (this.ring.newestAt === -Infinity) return null;
    const naniEnd = this.nani ? Infinity : this.naniEnd;
    const from = w.from !== undefined ? Math.max(w.from, naniEnd) : Math.max(w.to - LOOKBACK_MS, naniEnd + NANI_MARGIN_MS);
    if (!(w.to - from > 0)) return null;
    const t = trimSpeech(this.ring.slice(from, w.to));
    if (t.speechSec < MIN_SPEECH_SEC || !t.pcm.length) return null;
    return { audio: new Blob([encodeWav(t.pcm) as BlobPart], { type: "audio/wav" }), audioSec: t.audioSec, speechSec: t.speechSec };
  }

  close(): void {
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) void ctx.close().catch(() => {});
  }
}
