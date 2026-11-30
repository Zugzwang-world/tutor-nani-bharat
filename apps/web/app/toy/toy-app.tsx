"use client";
// /toy, the toy stand-in: Nani's face, Nani's line box (where Wispr Flow writes Aarav's words; a typed line plus
// Enter works too), a big paw (tap to talk, tap again to send, or the space bar outside the box), and the speaker
// for everything Nani says. The wiring (talk, call, routine, taps) is useToy, shared with /stage. `?flowlog` shows
// the Flow log panel.
import { useEffect } from "react";
import { FlowLog } from "@/components/hearing/flow-log";
import { LineBox } from "@/components/hearing/line-box";
import { focusHome } from "@/lib/hearing/focus";
import { NaniFace } from "./face";
import { CallBar, callLabel } from "./call-bar";
import { PawButton } from "./paw";
import { useToy } from "./use-toy";
import type { EyeState } from "./use-toy-core";

const LABEL: Record<EyeState, string> = {
  idle: "Tap the paw and talk to Nani",
  listening: "Listening… tap to send",
  thinking: "Nani is thinking…",
  speaking: "Nani is talking",
  calling: "Calling…",
  offline: "Nani is resting (offline)",
  sleepy: "Phir milenge! Say hello to wake Nani",
};

export function ToyApp() {
  const toy = useToy();
  const { core, call, stats: st } = toy;
  // After the wake tap the overlay goes away with the focus: Aarav's line gets it.
  useEffect(() => {
    if (core.awake) focusHome();
  }, [core.awake]);

  const timing = [
    st.reactionMs !== undefined && `reaction ${st.reactionMs} ms`,
    st.firstVoiceMs !== undefined && `voice ${st.firstVoiceMs} ms`,
    st.server && `stt ${st.server.stt} · brain ${st.server.brainFirst} · tts ${st.server.voiceFirst} · total ${st.server.total}`,
    st.fallback && `fallback ${st.fallback}`,
  ]
    .filter(Boolean)
    .join("  ·  ");

  return (
    <main className="fixed inset-0 flex select-none flex-col items-center justify-between bg-cream px-4 pb-6 pt-8 text-ink">
      <p className="rounded-full bg-paper/80 px-5 py-2 text-lg font-semibold text-muted shadow-sm" aria-live="polite">
        {call.call ? callLabel(call.call) : toy.listening ? LABEL.listening : LABEL[core.eyes]}
      </p>

      <NaniFace eyes={core.eyes} />

      <div className="flex w-full max-w-md flex-col items-center gap-3">
        {!call.call && (
          <LineBox
            look="toy"
            onSend={(text, source, info) => toy.say(text, source, info)}
            onBargeIn={() => toy.talk.stop()}
            naniTalking={core.eyes === "speaking"}
            naniSaying={toy.naniSaying}
            placeholder={core.micError ? `${core.micError}: speak with Flow, or type` : "Aarav's line: speak with Flow, or type"}
          />
        )}

        <PawButton
          listening={toy.listening}
          onTap={() => {
            toy.tap();
            focusHome();
          }}
          className="h-44 w-44 sm:h-52 sm:w-52"
        />
        {call.call ? (
          <CallBar call={call.call} onEnd={() => call.end("tap")} />
        ) : (
          <p className="text-sm text-muted">
            {toy.listening
              ? "Listening… tap to send"
              : core.awake && toy.mic === "pending"
                ? "Allow the microphone…"
                : "Tap the paw for sounds, or speak with Flow"}
          </p>
        )}
        {st.notice && (
          <p className="rounded-2xl bg-marigold-soft px-4 py-2 text-center text-sm font-bold text-[#a65f00]" role="status">
            {st.notice}
          </p>
        )}
        <p className="min-h-5 text-center text-xs text-muted/80">
          {st.heard !== undefined && <span>heard “{st.heard}”  ·  </span>}
          {timing}
        </p>
      </div>

      <FlowLog />

      {!core.awake && (
        <button
          type="button"
          onClick={() => toy.wake()}
          className="fixed inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-marigold-soft/95 text-ink"
        >
          <NaniFace eyes="offline" />
          <span className="rounded-full bg-marigold px-8 py-4 text-2xl font-extrabold text-paper shadow-lg">Tap to wake Nani</span>
        </button>
      )}
    </main>
  );
}
