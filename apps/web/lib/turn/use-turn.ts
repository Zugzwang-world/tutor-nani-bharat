"use client";
// React wrapper around TurnClient: one client per page, wired to the toy core (app/toy/use-toy.ts uses it on
// /toy and /stage). It replaced the old talking loop (app/toy/talk-loop.ts and use-talk.ts) with the same return value.
// TN-03: Kid Guard masks what the page shows of his words, and Learner Mode checks his words against his voice
// alongside the turn: the shadow recording (lib/hearing/shadow.ts) starts once the mic is open after the setup tap,
// and follows the face to know when Nani's audio ends (speaking, thinking with its reaction and music, a call).
import { useEffect, useRef, useState, type RefObject } from "react";
import { audioById } from "@/lib/audio";
import { ShadowMic } from "@/lib/hearing/shadow";
import { readKeyNotSet } from "@/lib/keys";
import { checkLearner } from "@/lib/learner/client";
import { guardText } from "@/lib/learner/guard";
import { naniLog } from "@/lib/nani-log";
import type { NaniEvent, TurnSource } from "@/lib/types";
import type { NaniPlayer } from "@/lib/voice/player";
import { TurnClient, type SendWall, type TalkStats, type TurnEyes } from "./client";
import { PawRecorder } from "./recorder";

export type { TalkStats } from "./client";

/** Calm reactions only: "Ooh!" and "Oho!" sound wrong after a sad or scared line. */
export const REACTION_IDS = ["reaction_hmm", "reaction_achha", "reaction_achha_achha", "reaction_haanji"];
/** The soft instrumental loop (kind "music") under a late reply. */
export const WAIT_MUSIC_ID = "wait_music";

/** What the talking loop is doing. The routine clock holds reminders until it is "idle". Calls and reminders don't change it. */
export type TalkState = "idle" | "listening" | "thinking" | "speaking";

export interface Talk {
  press: () => void;
  release: () => void;
  /** The child's words as text: `flow` for Wispr Flow's dictation, `typed` (the default) for a typed line. `pasteAt`: when Flow's words landed. */
  say: (text: string, source?: TurnSource, opts?: { pasteAt?: number }) => void;
  stop: () => void;
  /** Drop an open recording without sending it. */
  cancel: () => void;
  /** True while the microphone records a turn (read at tap time, never stale). */
  recording: () => boolean;
}

/** What the client needs from the toy core (app/toy/use-toy-core.ts `ToyCore` fits it). */
export interface TurnCore {
  player: NaniPlayer;
  setEyes: (e: TurnEyes) => void;
  sendWall: SendWall;
  micRef: RefObject<MediaStream | null>;
  sessionIdRef: RefObject<string>;
  lastEventRef: RefObject<NaniEvent | null>;
  clockOffsetRef: RefObject<number>;
  showTimingsRef: RefObject<boolean>;
  /** TN-03: the face (Nani's audio ends when it leaves speaking, thinking or calling) and the open mic, for the shadow recording. */
  eyes?: string;
  micReady?: boolean;
}

/** Faces while Nani's own audio may be playing: her reply, the reaction and wait music, a reminder, a call. */
const NANI_AUDIO_EYES = new Set(["speaking", "thinking", "calling"]);

/**
 * The shadow recording (Learner Mode's audio for word checks) is opt-in: on only with `?shadow=1` (DEMO v2's learner
 * moment). Off by default, so the stage behaves exactly as the 15-step gate tested it, and no local-network prompt or
 * word card appears unasked on the projector (TN-03 run call, the reviewer's pass). Paw turns are still checked.
 */
function shadowWanted(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("shadow") === "1";
}

/** Kid Guard's synchronous screen: what a person sees of his words. */
const maskChild = (text: string) => guardText(text, { who: "child" }).text_safe;

export interface TurnOptions {
  /** Nani's reply had [[call mumma]] / [[call papa]]: called once it has played. */
  onCall?: (who: "mumma" | "papa") => void;
  /** Nani's reply had [[bye]]: called once it has played. The page closes the session (and opens a new one on the next words). */
  onBye?: () => void;
}

const toTalkState = (e: TurnEyes): TalkState => (e === "listening" || e === "thinking" || e === "speaking" ? e : "idle");

export function useTurn(core: TurnCore, opts: TurnOptions = {}) {
  const optsRef = useRef(opts);
  useEffect(() => {
    optsRef.current = opts;
  });
  const [stats, setStats] = useState<TalkStats>({ turn: 0 });
  const [recording, setRecording] = useState(false);
  const [talkState, setTalkState] = useState<TalkState>("idle");
  const talkStateRef = useRef<TalkState>("idle");
  const [saying, setSaying] = useState<{ turn: number; text: string } | null>(null);
  const turnRef = useRef(0);
  const clientRef = useRef<TurnClient | null>(null);
  const { player, setEyes, sendWall, micRef, sessionIdRef, lastEventRef, clockOffsetRef, showTimingsRef } = core;

  // ---------- the shadow recording (TN-03): on after the setup tap, once the mic is open ----------
  const [shadow] = useState(() => new ShadowMic());
  useEffect(() => {
    if (core.micReady && micRef.current && shadowWanted()) void shadow.start(micRef.current);
  }, [core.micReady, micRef, shadow]);
  useEffect(() => shadow.naniAudio(NANI_AUDIO_EYES.has(core.eyes ?? "")), [core.eyes, shadow]);
  useEffect(() => () => shadow.close(), [shadow]);

  useEffect(() => {
    const music = audioById(WAIT_MUSIC_ID);
    const client = new TurnClient({
      player,
      recorder: new PawRecorder(),
      setEyes: (e) => {
        setEyes(e);
        const st = toTalkState(e);
        talkStateRef.current = st;
        setTalkState(st);
      },
      sendWall,
      mic: () => micRef.current,
      sessionId: () => sessionIdRef.current,
      lastEvent: () => {
        // Sent once: the turn right after a reminder knows about it; later turns don't.
        const e = lastEventRef.current;
        lastEventRef.current = null;
        return e;
      },
      clockOffsetMs: () => clockOffsetRef.current,
      showTimings: () => showTimingsRef.current,
      onStats: (s) => {
        turnRef.current = s.turn;
        setStats(s);
      },
      onRecording: setRecording,
      onSaying: (text) => setSaying({ turn: turnRef.current, text }),
      onCall: (who) => optsRef.current.onCall?.(who),
      onBye: () => optsRef.current.onBye?.(),
      log: naniLog,
      readKeyNotSet,
      reactions: REACTION_IDS.filter((id) => !!audioById(id)),
      music: music ? { id: music.id, file: music.file } : null,
      mask: maskChild,
      learner: {
        check: (req) => checkLearner(req),
        cut: (w) => {
          const c = shadow.cut(w);
          // Sizes only, never the audio: the founder's voice test reads this line in the console.
          console.log(`[shadow] ${w.source} cut: ${c ? `${c.audioSec.toFixed(2)} s window, ${c.speechSec.toFixed(2)} s speech, ${c.audio.size} bytes` : "none"}`);
          return c;
        },
      },
    });
    clientRef.current = client;
    return () => {
      client.stop();
      clientRef.current = null;
    };
  }, [player, setEyes, sendWall, micRef, sessionIdRef, lastEventRef, clockOffsetRef, showTimingsRef, shadow]);

  const [talk] = useState<Talk>(() => ({
    press: () => clientRef.current?.press(),
    release: () => clientRef.current?.release(),
    say: (text, source, opts) => clientRef.current?.say(text, source, opts),
    stop: () => clientRef.current?.stop(),
    cancel: () => clientRef.current?.cancel(),
    recording: () => !!clientRef.current?.recording,
  }));
  // Nani's sentence belongs to the turn it came from: a new turn clears it.
  const naniSaying = saying && saying.turn === stats.turn ? saying.text : null;
  return { talk, stats, recording, talkState, talkStateRef: talkStateRef as RefObject<TalkState>, naniSaying };
}

export type TurnHook = ReturnType<typeof useTurn>;
