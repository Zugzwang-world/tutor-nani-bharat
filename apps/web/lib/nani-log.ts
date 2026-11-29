// The page log: `window.__nani.log`, an array of events that the hearing and turn modules append on /stage and
// /toy. It is a contract and a test hook: `selftest.py script --via flow` reads replies, cues and timings from it,
// and the `?flowlog` panel shows it for the founder's voice test. Harmless in production (kept to the last 400).
// Every `at` is `performance.now()` in ms, rounded, so differences are page-local and monotonic. Client-only.
import type { Cue, FallbackId, LearnerEngine, LearnerVerdict, TurnEvent, TurnSource } from "./types";

type DoneMs = Extract<TurnEvent, { t: "done" }>["ms"];

export type NaniLogEvent =
  /** Text landed in Nani's line box. `dictation`: not typed key by key (Flow's paste, a drop, a phone keyboard's insert). */
  | { t: "insert"; at: number; inputType: string; text: string; dictation: boolean }
  /** The page saw the Flow key (Caps Lock, or mouse button 3 or 4) go down or up. Best effort: the page may never see it. */
  | { t: "flowKey"; at: number; down: boolean }
  /** A turn left the page: what was sent, and from which input. The first event of every turn. */
  | { t: "send"; at: number; turn: number; text: string; source: TurnSource }
  /** A dictation dropped because its words mostly matched what Nani just said (Flow heard her through the speakers). */
  | { t: "echoDrop"; at: number; text: string }
  /** The server's transcript (`heard`), always before the first `say`. */
  | { t: "heard"; at: number; turn: number; text: string }
  /** One sentence of Nani's reply arrived (its cues go to the wall when it starts playing). */
  | { t: "say"; at: number; turn: number; i: number; text: string; cues: Cue[] }
  /** That sentence started playing: the first `play` of a turn is the moment Nani is heard. */
  | { t: "play"; at: number; turn: number; i: number }
  /** A pre-made fallback line (`not_heard`, `voice_failed`, `slow_brain`, `offline`) ended the turn. */
  | { t: "fallback"; at: number; turn: number; id: FallbackId }
  /** The server answered "key not set" (no-keys mode): the note shown where Nani answers. */
  | { t: "notice"; at: number; turn: number; text: string }
  /** The server's `done` line, with its hop timings. */
  | { t: "done"; at: number; turn: number; ms: DoneMs }
  /** The reply carried [[bye]] and has finished playing: the page closed the session. */
  | { t: "bye"; at: number; turn: number }
  /** TN-03: a Learner Mode check returned for one target word (`heard` is Kid Guard's masked text). */
  | { t: "learner"; at: number; turn: number; target: string; verdict: LearnerVerdict; heard: string; snap: boolean; ms: number; engine: LearnerEngine };

type Omit_at<E> = E extends unknown ? Omit<E, "at"> & { at?: number } : never;

const MAX = 400;

declare global {
  interface Window {
    __nani?: { log: NaniLogEvent[] };
  }
}

/** Append one event to `window.__nani.log` (made on first use). `at` defaults to now. No-op on the server. */
export function naniLog(ev: Omit_at<NaniLogEvent>): void {
  if (typeof window === "undefined") return;
  const box = (window.__nani ??= { log: [] });
  const full = { ...ev, at: ev.at ?? Math.round(performance.now()) } as NaniLogEvent;
  box.log.push(full);
  if (box.log.length > MAX) box.log.splice(0, box.log.length - MAX);
}

/** The log as it is now (a copy), for the `?flowlog` panel. */
export function naniLogSnapshot(): NaniLogEvent[] {
  if (typeof window === "undefined") return [];
  return [...(window.__nani?.log ?? [])];
}
