// The turn client: one child turn, end to end, with no framework. The words come in as text (Wispr Flow's
// dictation or a typed line) or as the paw's recording; it posts /api/turn as docs/CONTRACTS.md says (plus
// `source`), reads the NDJSON stream and plays each sentence the moment it arrives, sending that sentence's cues
// to the wall as it starts. While Nani thinks: a calm reaction at the send, the wordless wait music from 2.5 s
// (fading out under her first sentence), and at 8 s the request is aborted and `slow_brain` plays.
//
// Every runtime dependency comes in through TurnDeps (the hook in use-turn.ts wires the real ones), and this
// file has only type imports, so the plain-Node harness (turn.test.mjs) loads it as it is.
import type { readKeyNotSet } from "@/lib/keys";
import type { naniLog } from "@/lib/nani-log";
import type { BoardState, Cue, FallbackId, LearnerResult, LearnerTurnCheck, LearnerVerdict, NaniEvent, TurnEvent, TurnSource, WallEvent } from "@/lib/types";
import type { Clip, NaniPlayer } from "@/lib/voice/player";
import type { Recorder } from "./recorder";

export interface TurnTiming {
  /** A shorter press is an accidental tap: it still stops Nani, but sends nothing. */
  minPressMs: number;
  /** A tap this soon after a paw send is a double tap: ignored, and the turn just sent goes on. */
  afterSendMs: number;
  /** No first sentence by then: Nani is really late, and the wait music fades in. */
  musicAtMs: number;
  musicFadeInMs: number;
  /** From the moment her first sentence is ready, wherever the music is. */
  musicFadeOutMs: number;
  /** No first sentence by then: abort the request and play `slow_brain` ("Ek baar phir bolo"). */
  slowBrainAtMs: number;
}

export const TIMING: TurnTiming = {
  minPressMs: 250,
  afterSendMs: 400,
  musicAtMs: 2500,
  musicFadeInMs: 300,
  musicFadeOutMs: 250,
  slowBrainAtMs: 8000,
};

const SFX_GAIN = 0.6; // tile and cheer effects; the music's level (about 12 dB under her voice) is in the file
const REACTION_FADE_MS = 200; // a reaction still playing when a fallback line takes over

type DoneMs = Extract<TurnEvent, { t: "done" }>["ms"];
type WallPayload<E extends WallEvent["event"]> = Extract<WallEvent, { event: E }>["payload"];

/** The face's states this client sets ("calling" when a call takes the paw, "offline" with no network). */
export type TurnEyes = "idle" | "listening" | "thinking" | "speaking" | "calling" | "offline";
/**
 * The wall events this client sends. One overload per event, so the toy core's generic `sendWall`
 * (app/toy/use-toy-core.ts) fits it: TypeScript cannot match two separately written generic payload types.
 */
export interface SendWall {
  (event: "cue", payload: WallPayload<"cue">): void;
  (event: "thinking", payload: WallPayload<"thinking">): void;
  (event: "speaking", payload: WallPayload<"speaking">): void;
  (event: "timings", payload: WallPayload<"timings">): void;
}
/** What the client needs from NaniPlayer (lib/voice/player.ts). */
export type TurnPlayer = Pick<NaniPlayer, "decode" | "load" | "play" | "playId" | "stopAll">;

/** The talking loop's numbers for the page (the toy's timing line, the stage caption). Same shape as before. */
export interface TalkStats {
  turn: number;
  source?: TurnSource;
  heard?: string;
  reaction?: string; // the reaction clip played at the send
  reactionMs?: number; // send -> reaction started
  firstSayMs?: number; // send -> first `say` line arrived (her first sentence is ready)
  firstVoiceMs?: number; // send -> her first sentence started playing (heard)
  musicAtMs?: number; // send -> wait music started (only when she was late)
  musicFadeLagMs?: number; // first sentence ready (or the fallback) -> the wait music silent
  server?: DoneMs;
  fallback?: FallbackId;
  notice?: string; // "Key not set: …": the server has no voice or brain key (lib/keys.ts)
}

/** His line's audio for a Learner Mode check: the shadow recording, trimmed, as a 16 kHz mono WAV. */
export interface LearnerCut {
  audio: Blob;
  /** The window cut from the mic buffer, before trimming (s). */
  audioSec: number;
  /** Seconds of detected speech in it. */
  speechSec: number;
}

/**
 * TN-03 Learner Mode (TN-02 C6: the check never slows Nani). Optional: without it the client is as before.
 * The check starts when the server's `heard` line arrives (the turn's request is already out) and is never awaited.
 */
export interface LearnerDeps {
  /** lib/learner/client.ts checkLearner: the on-device service, else /api/learner. Null when neither answered. */
  check: (req: { audio: Blob; flowText: string; targets?: string[] }) => Promise<LearnerResult | null>;
  /**
   * Cut his line from the shadow recording: a Flow line up to the paste (from the end of Nani's last audio, or about
   * 12 s back), or the paw's own window. Null when there is none (no mic buffer, Nani was talking, under 0.3 s of speech).
   */
  cut?: (w: { source: TurnSource; to: number; from?: number }) => LearnerCut | null;
}

export interface TurnDeps {
  player: TurnPlayer;
  recorder: Recorder;
  setEyes: (e: TurnEyes) => void;
  sendWall: SendWall;
  mic: () => MediaStream | null;
  sessionId: () => string;
  /** Read once per turn, when the request is built (the hook clears it: sent once). */
  lastEvent: () => NaniEvent | null;
  clockOffsetMs: () => number;
  showTimings: () => boolean;
  onStats: (s: TalkStats) => void;
  onRecording: (on: boolean) => void;
  /** A sentence of Nani's reply started playing (the stage's caption). */
  onSaying?: (text: string) => void;
  /** The reply had [[call mumma]] / [[call papa]]: called once it has played, never after a barge-in. */
  onCall?: (who: "mumma" | "papa") => void;
  /** The reply had [[bye]]: called once it has played, never after a barge-in. */
  onBye?: () => void;
  /** The page log (lib/nani-log.ts). */
  log: typeof naniLog;
  /** lib/keys.ts: the "key not set" body of a 503, else null. */
  readKeyNotSet: typeof readKeyNotSet;
  /** The calm reaction clip ids that exist in the manifest; one plays at every send, never the same twice running. */
  reactions: string[];
  /** The wait music (manifest id and file), or null when the manifest has none. */
  music: { id: string; file: string } | null;
  /** Kid Guard's synchronous screen (lib/learner/guard.ts guardText().text_safe): what a person sees of his words. Default: as is. */
  mask?: (text: string) => string;
  /** TN-03 Learner Mode word checks. */
  learner?: LearnerDeps;
  fetch?: typeof fetch;
  online?: () => boolean;
  timing?: Partial<TurnTiming>;
  url?: string;
}

interface Line {
  i: number;
  text: string;
  cues: Cue[];
  buffer: Promise<AudioBuffer | null>; // decoding starts the moment the line arrives
}

interface Turn {
  n: number;
  source: TurnSource;
  cut: LearnerCut | null; // his line's audio, cut at the send (Flow) or the release (paw)
  pawAudio?: Promise<Blob>;
  checked: boolean; // the word check has started
  ac: AbortController;
  t0: number;
  timers: ReturnType<typeof setTimeout>[];
  reaction: Clip | null;
  music: Clip | null;
  started: boolean; // her reply (or a fallback, or the notice) has come: no more waiting clips
  speaking: boolean; // the reaction has finished: sentences may play
  ending: boolean; // a fallback line will close the turn
  queue: Line[];
  current: Promise<void> | null; // the line (or fallback) playing now
  serverDone: boolean;
  over: boolean;
  stats: TalkStats;
  call?: "mumma" | "papa";
  bye: boolean;
}

interface Input {
  text?: string;
  audio?: Promise<Blob>;
  filename?: string;
  source: TurnSource;
  /** Flow: when his words landed in the box (the shadow cut ends there). */
  pasteAt?: number;
  /** The paw: the recording's window (performance.now()). */
  window?: { from: number; to: number };
}

/** At most this many word checks wait for the next turn (newest last). */
const MAX_CHECKS = 3;
const VERDICTS: readonly LearnerVerdict[] = ["correct", "close", "wrong"];
/** The wall shows the latest word card: the one to practise goes last. */
const VERDICT_ORDER: Record<LearnerVerdict, number> = { correct: 0, close: 1, wrong: 2 };

export class TurnClient {
  /** What the wall shows now; sent with every turn. */
  readonly board: BoardState = { spell: null, showing: null };
  private d: TurnDeps;
  private T: TurnTiming;
  private doFetch: typeof fetch;
  private online: () => boolean;
  private turn: Turn | null = null;
  private turnNo = 0;
  private sentAt = -Infinity; // when the last paw turn was sent
  private lastReaction: string | null = null;
  private musicLoad: Promise<AudioBuffer | null> | null = null;
  private musicBuffer: AudioBuffer | null = null;
  private checks: LearnerTurnCheck[] = []; // the latest word checks, sent once with the next turn

  constructor(deps: TurnDeps) {
    this.d = deps;
    this.T = { ...TIMING, ...deps.timing };
    this.doFetch = deps.fetch ?? ((input, init) => fetch(input, init));
    this.online = deps.online ?? (() => typeof navigator === "undefined" || navigator.onLine !== false);
  }

  /** A turn is in flight or the paw is recording. */
  get busy(): boolean {
    return !!this.turn || this.d.recorder.active;
  }

  /** The paw is recording a turn (the next tap sends it). */
  get recording(): boolean {
    return this.d.recorder.active;
  }

  // ---------- the paw ----------

  /** Start recording. Stops Nani first (barge-in), unless this is the second tap of a double tap on send. */
  press(): void {
    if (this.d.recorder.active) return;
    const sinceSend = performance.now() - this.sentAt;
    if (sinceSend < this.T.afterSendMs) {
      // A double tap on send would abort the turn just sent and open a recording that the 15 s cap then sends.
      console.log(`[toy] tap ignored: ${Math.round(sinceSend)} ms after a send`);
      return;
    }
    this.stop();
    const mic = this.d.mic();
    if (!mic || !this.d.recorder.start(mic)) return;
    this.d.onRecording(true);
    this.d.setEyes("listening");
  }

  /** Send the recording (a press shorter than 250 ms sends nothing). */
  release(): void {
    const r = this.d.recorder.stop();
    if (!r) return;
    this.d.onRecording(false);
    if (r.heldMs < this.T.minPressMs) {
      this.d.setEyes("idle");
      return;
    }
    this.sentAt = performance.now();
    void this.run({ audio: r.blob, filename: r.filename, source: "paw", window: { from: this.sentAt - r.heldMs, to: this.sentAt } });
  }

  /** Drop the recording without sending it: a call took over the paw (the face shows the call). */
  cancel(): void {
    if (!this.d.recorder.active) return;
    this.d.recorder.cancel();
    this.d.onRecording(false);
    this.d.setEyes("calling");
  }

  /** The child's words as text (Flow's dictation, or a typed line): stops Nani if she is talking, then sends. */
  say(text: string, source: TurnSource = "typed", opts: { pasteAt?: number } = {}): void {
    const words = text.trim();
    if (!words) return;
    this.stop();
    void this.run({ text: words, source, pasteAt: opts.pasteAt });
  }

  /** The word checks waiting for the next turn (a copy). */
  get pendingChecks(): LearnerTurnCheck[] {
    return [...this.checks];
  }

  /** Stop all sound and the turn in flight (its request is aborted). */
  stop(): void {
    this.d.player.stopAll();
    const t = this.turn;
    if (!t) return;
    t.ac.abort();
    this.finish(t);
  }

  // ---------- one turn ----------

  private async run(input: Input): Promise<void> {
    const t: Turn = {
      n: ++this.turnNo,
      source: input.source,
      cut: this.cutLine(input),
      pawAudio: input.source === "paw" ? input.audio : undefined,
      checked: false,
      ac: new AbortController(),
      t0: performance.now(),
      timers: [],
      reaction: null,
      music: null,
      started: false,
      speaking: false,
      ending: false,
      queue: [],
      current: null,
      serverDone: false,
      over: false,
      // His words show as the caption at once, before the server's `heard` (Flow and typed lines), screened by Kid Guard.
      stats: input.text ? { turn: this.turnNo, source: input.source, heard: this.mask(input.text) } : { turn: this.turnNo, source: input.source },
      bye: false,
    };
    this.turn = t;
    this.d.log({ t: "send", turn: t.n, text: this.mask(input.text ?? ""), source: input.source });

    const reaction = this.pickReaction();
    t.reaction = reaction ? this.d.player.playId(reaction) : null;
    if (reaction && t.reaction) {
      t.stats.reaction = reaction;
      t.stats.reactionMs = since(t);
    }
    this.emitStats(t);
    this.d.setEyes("thinking");
    this.d.sendWall("thinking", { on: true });
    this.loadMusic();
    t.timers.push(
      setTimeout(() => this.startMusic(t), this.T.musicAtMs),
      setTimeout(() => {
        if (t.over || t.started) return;
        t.ac.abort();
        void this.endWith(t, "slow_brain");
      }, this.T.slowBrainAtMs),
    );

    try {
      const fd = new FormData();
      if (input.text) fd.append("text", input.text);
      else if (input.audio) fd.append("audio", await input.audio, input.filename ?? "turn.webm");
      fd.append("source", input.source);
      fd.append("sessionId", this.d.sessionId());
      fd.append("board", JSON.stringify(this.board));
      fd.append("lastEvent", JSON.stringify(this.d.lastEvent()));
      fd.append("clockOffsetMs", String(this.d.clockOffsetMs()));
      // TN-03: the latest word checks, sent once (Nani corrects a word only once), and the paw's clip length for
      // Kid Guard's hallucination check.
      const checks = this.takeChecks();
      if (checks.length) fd.append("learner", JSON.stringify(checks));
      if (input.window) {
        fd.append("audioSec", (t.cut?.audioSec ?? (input.window.to - input.window.from) / 1000).toFixed(2));
        if (t.cut) fd.append("speechSec", t.cut.speechSec.toFixed(2));
      }
      const res = await this.doFetch(this.d.url ?? "/api/turn", { method: "POST", body: fd, signal: t.ac.signal });
      const noKey = res.ok ? null : await this.d.readKeyNotSet(res);
      if (noKey) return this.endWithNotice(t, noKey.note, input.text);
      if (!res.ok || !res.body) throw new Error(`turn ${res.status}`);
      await readNdjson(res.body, (ev) => this.handle(t, ev));
      if (!t.over && !t.serverDone) {
        // the stream ended without `done`
        if (!t.started) void this.endWith(t, "slow_brain");
        else this.serverDone(t);
      }
    } catch (e) {
      if (t.ac.signal.aborted || t.over) return;
      console.warn("[toy] turn failed", e);
      void this.endWith(t, this.online() ? "slow_brain" : "offline");
    }
  }

  /** One NDJSON line. Never awaits: decoding starts here and playback runs on its own. */
  private handle(t: Turn, ev: TurnEvent): void {
    if (t.over) return;
    switch (ev.t) {
      case "heard": {
        const heard = this.mask(ev.text);
        t.stats.heard = heard;
        this.d.log({ t: "heard", turn: t.n, text: heard });
        this.emitStats(t);
        if (heard) this.checkWords(t, heard); // alongside the turn, never awaited
        break;
      }
      case "say": {
        if (t.ending) return; // a fallback is closing the turn (the server sends nothing after one)
        const first = t.stats.firstSayMs === undefined;
        if (first) t.stats.firstSayMs = since(t); // stamped on arrival, as the old loop did
        const buffer = ev.audio ? this.d.player.decode(b64ToBytes(ev.audio)) : Promise.resolve(null);
        t.queue.push({ i: ev.i, text: ev.text, cues: ev.cues, buffer });
        this.d.log({ t: "say", turn: t.n, i: ev.i, text: ev.text, cues: ev.cues });
        if (first) this.emitStats(t);
        for (const c of ev.cues) {
          if (c.type === "call") t.call = c.who;
          if (c.type === "bye") t.bye = true;
        }
        if (!t.started) void this.startVoice(t);
        else this.playNext(t);
        break;
      }
      case "fallback":
        void this.endWith(t, ev.id);
        break;
      case "done":
        t.stats.server = ev.ms;
        this.emitStats(t);
        this.d.log({ t: "done", turn: t.n, ms: ev.ms });
        console.log(`[toy] turn ${t.n}`, { ...t.stats });
        this.d.sendWall("timings", { show: this.d.showTimings(), ms: ev.ms });
        // `done` with nothing to play and no fallback (the server always sends one, so this is a guard):
        // say "Ek baar phir bolo" now instead of waiting for the 8 s timer.
        if (!t.started) void this.endWith(t, "slow_brain");
        else this.serverDone(t);
        break;
    }
  }

  private serverDone(t: Turn): void {
    t.serverDone = true;
    if (t.speaking && !t.ending && !t.current && t.queue.length === 0) this.finish(t);
  }

  // ---------- waiting ----------

  /** Calm reactions only, never the same one twice running. */
  private pickReaction(): string | undefined {
    const all = this.d.reactions;
    const pool = all.filter((id) => id !== this.lastReaction);
    const id = pool.length ? pool[Math.floor(Math.random() * pool.length)] : all[0];
    if (id) this.lastReaction = id;
    return id;
  }

  /** Once per page, after the wake tap: a copy of the music loop with a 300 ms fade-in written into its first samples. */
  private loadMusic(): void {
    const m = this.d.music;
    if (this.musicLoad || !m) return;
    this.musicLoad = this.d.player.load(m.file).then((b) => {
      if (!b) {
        this.musicLoad = null; // no audio context yet, or offline: try again next turn
        return null;
      }
      const n = Math.min(b.length, Math.round((b.sampleRate * this.T.musicFadeInMs) / 1000));
      for (let c = 0; c < b.numberOfChannels; c++) {
        const x = b.getChannelData(c);
        for (let i = 0; i < n; i++) x[i] *= i / n;
      }
      this.musicBuffer = b;
      return b;
    });
  }

  /** Nani is really late: the wait music fades in. The wall keeps its thinking scene. */
  private startMusic(t: Turn): void {
    const m = this.d.music;
    if (t.over || t.started || !m) return;
    // Without the faded copy (still loading), the plain file: same level, no fade-in.
    t.music = this.musicBuffer ? this.d.player.play(this.musicBuffer, m.id) : this.d.player.playId(m.id);
    if (!t.music) return;
    t.stats.musicAtMs = since(t);
    this.emitStats(t);
    console.log(`[toy] turn ${t.n} wait music at ${t.stats.musicAtMs} ms`);
  }

  /** Fade the wait music out from wherever it is; resolves when it is silent. */
  private fadeMusic(t: Turn): Promise<void> {
    const m = t.music;
    if (!m?.playing()) return Promise.resolve();
    const from = performance.now();
    return m.fade(this.T.musicFadeOutMs).then(() => {
      t.stats.musicFadeLagMs = Math.round(performance.now() - from);
      this.emitStats(t);
    });
  }

  // ---------- playing ----------

  /** Her first sentence is ready: it plays now, the music fading out under it. Only a reaction still playing finishes first. */
  private async startVoice(t: Turn): Promise<void> {
    if (t.started || t.over) return;
    t.started = true;
    this.clearTimers(t);
    this.d.sendWall("thinking", { on: false });
    void this.fadeMusic(t);
    if (t.reaction?.playing()) await t.reaction.ended;
    if (t.over) return;
    t.speaking = true;
    this.d.setEyes("speaking");
    this.d.sendWall("speaking", { on: true });
    this.playNext(t);
  }

  private playNext(t: Turn): void {
    if (t.over || t.current || !t.speaking) return;
    const line = t.queue.shift();
    if (!line) {
      if (t.serverDone && !t.ending) this.finish(t);
      return;
    }
    t.current = this.playLine(t, line)
      .catch((e) => console.warn("[toy] sentence failed", e))
      .then(() => {
        t.current = null;
        this.playNext(t);
      });
  }

  /** One sentence: its cues to the wall (with the tile and cheer effects), any animal sound, the speech, then the song. */
  private async playLine(t: Turn, line: Line): Promise<void> {
    const buffer = await line.buffer;
    if (t.over) return;
    this.d.log({ t: "play", turn: t.n, i: line.i }); // the sentence starts (its cues go out now): the first is when Nani is heard
    for (const c of line.cues) {
      this.d.sendWall("cue", { cue: c });
      this.track(c);
      if (c.type === "tile") this.d.player.playId(c.result === "right" ? "sfx_tada" : "sfx_oops", SFX_GAIN);
      if (c.type === "cheer") this.d.player.playId("sfx_cheer", SFX_GAIN);
    }
    for (const c of line.cues) {
      if (c.type !== "sound") continue;
      const clip = this.d.player.playId(`animal_${c.name}`);
      if (clip) await clip.ended;
      if (t.over) return;
    }
    if (buffer) {
      const clip = this.d.player.play(buffer, `say_${line.i}`);
      if (clip) {
        if (line.text) this.d.onSaying?.(line.text);
        if (t.stats.firstVoiceMs === undefined) {
          t.stats.firstVoiceMs = since(t);
          this.emitStats(t);
        }
        await clip.ended;
        if (t.over) return;
      }
    }
    if (line.cues.some((c) => c.type === "song")) {
      const clip = this.d.player.playId("song");
      if (clip) await clip.ended;
    }
  }

  // ---------- ending ----------

  /** End the turn with a pre-made fallback line, after the sentence playing now (if any). */
  private async endWith(t: Turn, id: FallbackId): Promise<void> {
    if (t.over || t.ending) return;
    t.ending = true;
    t.serverDone = true;
    t.queue = [];
    t.stats.fallback = id;
    this.d.log({ t: "fallback", turn: t.n, id });
    this.emitStats(t);
    this.clearTimers(t);
    if (!t.started) {
      t.started = true;
      this.d.sendWall("thinking", { on: false });
    }
    await Promise.all([this.fadeMusic(t), t.reaction?.playing() ? t.reaction.fade(REACTION_FADE_MS) : undefined]);
    while (t.current && !t.over) await t.current;
    if (t.over) return;
    this.d.setEyes("speaking");
    const clip = this.d.player.playId(id);
    if (clip) {
      t.current = clip.ended;
      await clip.ended;
      t.current = null;
    }
    this.finish(t);
  }

  /**
   * The server cannot answer without its keys: no fallback line (that would sound like a slow Nani). The turn ends
   * at once and the notice is shown where Nani's answer goes (the stage's caption, the toy's line).
   */
  private endWithNotice(t: Turn, note: string, typed?: string): void {
    if (t.over) return;
    if (typed) t.stats.heard = this.mask(typed);
    t.stats.notice = note;
    t.started = true; // no wait music
    console.warn(`[toy] turn ${t.n}: ${note}`);
    this.d.log({ t: "notice", turn: t.n, text: note });
    this.emitStats(t);
    this.finish(t);
  }

  private finish(t: Turn): void {
    if (t.over) return;
    t.over = true;
    this.clearTimers(t);
    void this.fadeMusic(t); // never left running (a barge-in has already stopped it)
    console.log(`[toy] turn ${t.n} end`, { ...t.stats, aborted: t.ac.signal.aborted });
    this.d.sendWall("thinking", { on: false });
    this.d.sendWall("speaking", { on: false });
    if (this.turn === t) this.turn = null;
    const recording = this.d.recorder.active;
    if (!recording) this.d.setEyes(this.online() ? "idle" : "offline");
    if (t.ac.signal.aborted || recording) return; // a barge-in: no call, no goodbye
    // `bye` is logged first, so a throwing callback cannot hide it from the self-test; the page closes the
    // session in onBye, in the same task. A reply with both a call and a bye fires both: the page decides.
    if (t.bye) this.d.log({ t: "bye", turn: t.n });
    if (t.call) this.d.onCall?.(t.call);
    if (t.bye) this.d.onBye?.();
  }

  // ---------- Learner Mode (TN-03) ----------

  private mask(text: string): string {
    if (!text || !this.d.mask) return text;
    try {
      return this.d.mask(text);
    } catch {
      return "";
    }
  }

  /** His line's audio, cut at the send: before Nani's reaction plays, so the cut never holds her voice. */
  private cutLine(input: Input): LearnerCut | null {
    const cut = this.d.learner?.cut;
    if (!cut || (input.source !== "flow" && input.source !== "paw")) return null;
    try {
      return input.window
        ? cut({ source: input.source, from: input.window.from, to: input.window.to })
        : cut({ source: input.source, to: input.pasteAt ?? performance.now() });
    } catch (e) {
      console.warn("[toy] shadow cut failed", e);
      return null;
    }
  }

  /**
   * Check his words against his voice (Flow: the shadow cut; the paw: the cut, else its own recording). `flowText` is
   * the server's `heard` (Kid Guard's text). When it returns: a word card per check on the wall, a `learner` log
   * event, and the checks wait for the next turn. Nothing here is awaited by the turn.
   */
  private checkWords(t: Turn, text: string): void {
    const L = this.d.learner;
    if (!L || t.checked || (t.source !== "flow" && t.source !== "paw")) return;
    if (text.startsWith("(")) return; // "(Aarav made a sound, not words…)": a roar has no word to check
    t.checked = true;
    const targets = this.targetsFor(text);
    const t0 = performance.now();
    void (async () => {
      try {
        const audio = t.cut?.audio ?? (t.pawAudio ? await t.pawAudio : null);
        if (!audio || !audio.size) return;
        const r = await L.check({ audio, flowText: text, ...(targets ? { targets } : {}) });
        const list = (r?.checks ?? []).filter((c) => c && typeof c.target === "string" && c.target.trim() && VERDICTS.includes(c.verdict));
        if (!r || !list.length) return;
        const ms = Math.round(performance.now() - t0);
        for (const c of list.sort((a, b) => VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict])) {
          const target = c.target.trim();
          const heard = this.mask(typeof c.heard === "string" ? c.heard : "");
          this.d.log({ t: "learner", turn: t.n, target, verdict: c.verdict, heard, snap: !!c.snap, ms, engine: r.engine });
          this.addCheck({ target, verdict: c.verdict, heard });
          const cue: Cue = { type: "word", target, verdict: c.verdict, ...(heard ? { heard } : {}), ...(c.hint ? { hint: this.mask(c.hint) } : {}) };
          this.d.sendWall("cue", { cue });
        }
      } catch (e) {
        console.warn("[toy] word check failed", e);
      }
    })();
  }

  /** The words he was looking at that he said: the wall's card or spelling word, or a tile letter. Else the client's default. */
  private targetsFor(text: string): string[] | undefined {
    const said = new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map((w) => w.normalize("NFC")));
    const b = this.board;
    const out: string[] = [];
    const show = b.showing?.type === "show" ? b.showing.word : null;
    for (const w of [show, b.spell?.word]) {
      if (!w || !said.has(w.toLowerCase()) || out.some((o) => o.toLowerCase() === w.toLowerCase())) continue;
      out.push(w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    }
    if (!out.length && b.spell && !b.spell.filled && said.size === 1) {
      const only = [...said][0].toUpperCase();
      if (only.length === 1 && b.spell.tiles.some((x) => x.toUpperCase() === only)) out.push(only);
    }
    return out.length ? out : undefined;
  }

  private addCheck(c: LearnerTurnCheck): void {
    this.checks = [...this.checks.filter((x) => x.target.toLowerCase() !== c.target.toLowerCase()), c].slice(-MAX_CHECKS);
  }

  private takeChecks(): LearnerTurnCheck[] {
    const c = this.checks;
    this.checks = [];
    return c;
  }

  private clearTimers(t: Turn): void {
    for (const id of t.timers) clearTimeout(id);
    t.timers = [];
  }

  private track(c: Cue): void {
    const b = this.board;
    if (c.type === "spell") b.spell = { word: c.word, gap: c.gap, tiles: c.tiles, filled: false };
    else if (c.type === "tile" && c.result === "right" && b.spell) b.spell = { ...b.spell, filled: true };
    if (c.type === "show" || c.type === "count" || c.type === "choices" || c.type === "cheer" || c.type === "spell") b.showing = c;
  }

  /** Only the latest turn reports: a late fade from a turn that was cut off never overwrites the new one. */
  private emitStats(t: Turn): void {
    if (this.turn === t || (this.turn === null && t.n === this.turnNo)) this.d.onStats({ ...t.stats });
  }
}

function since(t: Turn): number {
  return Math.round(performance.now() - t.t0);
}

function b64ToBytes(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) out[k] = bin.charCodeAt(k);
  return out.buffer;
}

/**
 * Read an NDJSON body, calling `onEvent` for each line the moment its newline arrives (a line may span chunks).
 * A malformed line throws, which ends the turn like a failed request. A last line with no newline is read when it
 * parses and ignored when it does not (a cut stream), as the old loop ignored it.
 */
export async function readNdjson(body: ReadableStream<Uint8Array>, onEvent: (ev: TurnEvent) => void): Promise<void> {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    const from = buf.length; // what is already buffered holds no newline
    buf += done ? dec.decode() : dec.decode(value, { stream: true });
    let start = 0;
    for (let nl = buf.indexOf("\n", from); nl >= 0; nl = buf.indexOf("\n", start)) {
      const line = buf.slice(start, nl).trim();
      start = nl + 1;
      if (line) onEvent(JSON.parse(line) as TurnEvent);
    }
    buf = buf.slice(start);
    if (done) {
      const last = buf.trim();
      let ev: TurnEvent | null = null;
      try {
        ev = last ? (JSON.parse(last) as TurnEvent) : null;
      } catch {}
      if (ev) onEvent(ev);
      return;
    }
  }
}
