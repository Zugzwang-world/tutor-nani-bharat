"use client";
// React wrapper around TurnClient: one client per page, wired to the toy core. Its return value is a drop-in for
// useTalk(core, opts) in app/toy/use-talk.ts, plus `say(text, source)` and an `onBye` option.
import { useEffect, useRef, useState, type RefObject } from "react";
import { audioById } from "@/lib/audio";
import { readKeyNotSet } from "@/lib/keys";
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
  /** The child's words as text: `flow` for Wispr Flow's dictation, `typed` (the default) for a typed line. */
  say: (text: string, source?: TurnSource) => void;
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
}

export interface TurnOptions {
  /** Nani's reply had [[call mumma]] / [[call papa]]: called once it has played. */
  onCall?: (who: "mumma" | "papa") => void;
  /** Nani's reply had [[bye]]: called once it has played. The session id is already new (the next words start a new session). */
  onBye?: () => void;
}

/** `?core=v2` is in the address: the page runs this client instead of the old loop. False on the server. */
export function coreV2(): boolean {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).get("core") === "v2";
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
      onBye: () => {
        sessionIdRef.current = crypto.randomUUID(); // the session closed: the next words start a new one
        optsRef.current.onBye?.();
      },
      log: naniLog,
      readKeyNotSet,
      reactions: REACTION_IDS.filter((id) => !!audioById(id)),
      music: music ? { id: music.id, file: music.file } : null,
    });
    clientRef.current = client;
    return () => {
      client.stop();
      clientRef.current = null;
    };
  }, [player, setEyes, sendWall, micRef, sessionIdRef, lastEventRef, clockOffsetRef, showTimingsRef]);

  const [talk] = useState<Talk>(() => ({
    press: () => clientRef.current?.press(),
    release: () => clientRef.current?.release(),
    say: (text, source) => clientRef.current?.say(text, source),
    stop: () => clientRef.current?.stop(),
    cancel: () => clientRef.current?.cancel(),
    recording: () => !!clientRef.current?.recording,
  }));
  // Nani's sentence belongs to the turn it came from: a new turn clears it.
  const naniSaying = saying && saying.turn === stats.turn ? saying.text : null;
  return { talk, stats, recording, talkState, talkStateRef: talkStateRef as RefObject<TalkState>, naniSaying };
}

export type TurnHook = ReturnType<typeof useTurn>;
