// The paw's recording: one tap starts it, the next tap sends it. Framework-free and browser-only (MediaRecorder).
// The turn client decides what a recording means (barge-in, the 250 ms minimum, the 400 ms double-tap guard)
// and posts it. No runtime imports, so the plain-Node harness (turn.test.mjs) can load this file as it is.

/** The recording types, in the contract's order: the first this browser supports is used (docs/CONTRACTS.md). */
export const RECORD_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

export interface Recorded {
  /** The recording, once the recorder has flushed its last chunk. */
  blob: Promise<Blob>;
  /** `turn.webm`, `turn.mp4` or `turn.ogg`: the form field's file name. */
  filename: string;
  /** How long the paw was held (ms). */
  heldMs: number;
}

export interface Recorder {
  readonly active: boolean;
  /** Start recording the open microphone. False when the browser cannot record it. */
  start(mic: MediaStream): boolean;
  /** Stop and hand over the recording; null when nothing was recording. */
  stop(): Recorded | null;
  /** Stop and throw the recording away. */
  cancel(): void;
}

export function pickRecordType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  return RECORD_TYPES.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
}

export function extOf(mime: string): string {
  return mime.includes("mp4") ? "mp4" : mime.includes("ogg") ? "ogg" : "webm";
}

interface Open {
  rec: MediaRecorder;
  parts: Blob[];
  mime: string;
  at: number;
}

export class PawRecorder implements Recorder {
  private open: Open | null = null;

  get active(): boolean {
    return !!this.open;
  }

  start(mic: MediaStream): boolean {
    if (this.open) return true;
    const mime = pickRecordType();
    let rec: MediaRecorder;
    try {
      rec = mime ? new MediaRecorder(mic, { mimeType: mime }) : new MediaRecorder(mic);
    } catch (e) {
      console.warn("[toy] recorder failed", e);
      return false;
    }
    const o: Open = { rec, parts: [], mime: rec.mimeType || mime || "audio/webm", at: performance.now() };
    rec.ondataavailable = (e) => {
      if (e.data.size) o.parts.push(e.data);
    };
    try {
      rec.start();
    } catch (e) {
      console.warn("[toy] recorder failed to start", e);
      return false;
    }
    this.open = o;
    return true;
  }

  stop(): Recorded | null {
    const o = this.open;
    if (!o) return null;
    this.open = null;
    const heldMs = performance.now() - o.at;
    const blob = new Promise<Blob>((resolve) => {
      o.rec.onstop = () => resolve(new Blob(o.parts, { type: o.mime }));
    });
    try {
      o.rec.stop();
    } catch {}
    return { blob, filename: `turn.${extOf(o.mime)}`, heldMs };
  }

  cancel(): void {
    const o = this.open;
    if (!o) return;
    this.open = null;
    try {
      o.rec.stop();
    } catch {}
  }
}
