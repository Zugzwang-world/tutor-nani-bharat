"use client";
// Nani's line box (TN-01, brief 5.1): where Wispr Flow writes Aarav's words, on /stage and /toy.
//
// - A dictation (Flow's paste, see lib/hearing/dictation.ts) sends by itself after QUIET_MS, so a trailing Enter
//   (Flow's "press enter") or a second paste folds into the same send. A typed line sends on Enter. One send
//   function reads the box and clears it, so a second call finds it empty: never two sends.
// - The box is uncontrolled: Flow's paste and the value poll never fight a React value.
// - Focus home: the box keeps the cursor across turns (lib/hearing/focus.ts).
// - The Flow key, when the page sees it: the badge says listening, and a talking Nani stops (barge-in).
// - The echo guard drops a dictation that is Nani's own voice heard back (lib/hearing/echo.ts); a real dictation
//   while she talks stops her and sends.
// - The badge by the box: ready, listening, got his words, sent.
// - Kid Guard (TN-03): what a person sees of his words is screened. While Flow's paste waits for its quiet gap the
//   box shows the masked text over the raw one (the raw value stays in the field, untouched, so the paste watcher and
//   the send are unchanged), and the page log's insert and echoDrop text is the masked text.
// Page log events from here: insert, echoDrop (and flowKey from lib/hearing/flow-key.ts).
import { useEffect, useRef, useState } from "react";
import { watchDictation, type InsertInfo } from "@/lib/hearing/dictation";
import { EchoGuard } from "@/lib/hearing/echo";
import { watchFlowKey } from "@/lib/hearing/flow-key";
import { focusHome, isNaniLine, isTextField, LINE_ATTR } from "@/lib/hearing/focus";
import { guardText } from "@/lib/learner/guard";
import { naniLog } from "@/lib/nani-log";
import "./hearing.css";

/** Kid Guard's synchronous screen (never throws by contract; if it does, show nothing of his words). */
function screened(text: string): string {
  if (!text) return text;
  try {
    return guardText(text, { who: "child" }).text_safe;
  } catch {
    return "";
  }
}

/** A dictation sends this long after the last insertion (folds Flow's trailing Enter or a second paste). */
export const QUIET_MS = 400;
/** The listening badge falls back to ready this long after the last Flow key event with no words. */
const LISTEN_MS = 20_000;
const SENT_MS = 1500;

export type LineSource = "flow" | "typed";
type Badge = "ready" | "listening" | "landed" | "sent" | "echo";

const BADGE: Record<Badge, string> = {
  ready: "Flow ready",
  listening: "Listening…",
  landed: "Got his words",
  sent: "Sent to Nani",
  echo: "Nani's own voice: skipped",
};

export interface LineBoxProps {
  /** One send: the box's text, where it came from, and (Flow) when his words landed (the shadow cut ends there). */
  onSend: (text: string, source: LineSource, info: { pasteAt?: number }) => void;
  /** Stop Nani now (the Flow key, or a real dictation while she talks). */
  onBargeIn: () => void;
  /** Nani is talking now (her reply, a fallback line or a reminder). */
  naniTalking: boolean;
  /** The sentence Nani is saying now (fed to the echo guard). */
  naniSaying: string | null;
  placeholder?: string;
  /** "stage" (dark dock) or "toy" (cream page). */
  look?: "stage" | "toy";
}

export function LineBox({ onSend, onBargeIn, naniTalking, naniSaying, placeholder = "Aarav's line: speak with Flow, or type", look = "stage" }: LineBoxProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [guard] = useState(() => new EchoGuard());
  const [badge, setBadge] = useState<Badge>("ready");
  const [hasText, setHasText] = useState(false);
  // Kid Guard's text over the raw value, only when it differs (a crude word or a phone number in his words).
  const [masked, setMasked] = useState<string | null>(null);
  const refresh = () => {
    const v = ref.current?.value ?? "";
    setHasText(!!v.trim());
    const s = screened(v);
    setMasked(s === v ? null : s);
  };
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  });
  const pasteAt = useRef<number | undefined>(undefined); // the last dictation's landing time

  // Latest props for the listeners, which are set up once.
  const props = useRef({ onSend, onBargeIn });
  useEffect(() => {
    props.current = { onSend, onBargeIn };
  });

  // Nani's words for the echo guard.
  useEffect(() => {
    if (naniSaying) guard.naniSaid(naniSaying);
  }, [guard, naniSaying]);
  useEffect(() => {
    guard.naniTalking(naniTalking);
  }, [guard, naniTalking]);

  // The badge goes back to ready by itself.
  const badgeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showBadge = (b: Badge, ms?: number) => {
    if (badgeTimer.current) clearTimeout(badgeTimer.current);
    badgeTimer.current = ms ? setTimeout(() => setBadge("ready"), ms) : null;
    setBadge(b);
  };
  const showBadgeRef = useRef(showBadge);
  useEffect(() => {
    showBadgeRef.current = showBadge;
  });

  // ---------- the one send ----------
  const quiet = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flowPending = useRef(false); // a dictation landed since the last send: the send is "flow"
  const sendNowRef = useRef<() => void>(() => {});
  useEffect(() => {
    sendNowRef.current = () => {
      const el = ref.current;
      if (quiet.current) clearTimeout(quiet.current);
      quiet.current = null;
      if (!el) return;
      const text = el.value.trim();
      if (!text) return;
      const source: LineSource = flowPending.current ? "flow" : "typed";
      const at = source === "flow" ? pasteAt.current : undefined;
      flowPending.current = false;
      pasteAt.current = undefined;
      el.value = "";
      setHasText(false);
      setMasked(null);
      showBadgeRef.current("sent", SENT_MS);
      props.current.onSend(text, source, { pasteAt: at });
      focusHome();
    };
  });

  // ---------- dictation, typing, echo, barge-in ----------
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onInsert = (i: InsertInfo) => {
      naniLog({ t: "insert", at: i.at, inputType: i.inputType, text: screened(i.text), dictation: i.dictation });
      refreshRef.current();
      if (!i.dictation) {
        // He is typing (or fixing Flow's words): no auto-send; Enter sends.
        if (quiet.current) clearTimeout(quiet.current);
        quiet.current = null;
        return;
      }
      if (guard.isEcho(i.text)) {
        naniLog({ t: "echoDrop", text: screened(i.text) });
        const rest = el.value.replace(i.text, "");
        el.value = rest.trim() ? rest : "";
        refreshRef.current();
        showBadgeRef.current("echo", SENT_MS);
        return;
      }
      if (guard.isTalking) props.current.onBargeIn();
      flowPending.current = true;
      pasteAt.current = i.at;
      showBadgeRef.current("landed");
      if (quiet.current) clearTimeout(quiet.current);
      quiet.current = setTimeout(() => sendNowRef.current(), QUIET_MS);
    };
    const w = watchDictation(el, onInsert, { touchRule: "any" });
    return () => {
      w.dispose();
      if (quiet.current) clearTimeout(quiet.current);
    };
  }, [guard]);

  // ---------- the Flow key (best effort) ----------
  useEffect(
    () =>
      watchFlowKey(() => {
        // A parent dictating into the chat composer uses the same key: that is not Aarav, so Nani goes on.
        const a = document.activeElement;
        if (isTextField(a) && !isNaniLine(a)) return;
        if (guard.isTalking) props.current.onBargeIn();
        if (!quiet.current) showBadgeRef.current("listening", LISTEN_MS);
        focusHome();
      }),
    [guard],
  );

  // ---------- focus home ----------
  useEffect(() => {
    focusHome(); // on mount (page load, or back after a call)
    const onFocus = () => focusHome();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  useEffect(
    () => () => {
      if (badgeTimer.current) clearTimeout(badgeTimer.current);
    },
    [],
  );

  return (
    <div className="hear-line" data-look={look}>
      <div className="hear-form">
        <span className="hear-field" data-masked={masked !== null || undefined}>
        <input
          ref={ref}
          {...{ [LINE_ATTR]: "" }}
          defaultValue=""
          onInput={() => refresh()}
          onKeyDown={(e) => {
            // Enter sends at once (a typed line, or Flow's "press enter" inside the quiet gap); an empty box ignores it.
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            sendNowRef.current();
          }}
          onBlur={() => {
            // Lost the cursor to nothing or to a button (a chat bubble, an agent chip, a drawer button): take it back,
            // so Flow's next paste has somewhere to land. focusHome() never takes it from a text field (the chat
            // composer) or a dialog (a profile, the call panel); the window losing focus keeps this box as activeElement.
            setTimeout(() => focusHome(), 0);
          }}
          placeholder={placeholder}
          className="hear-input"
          aria-label="Aarav's line"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="send"
        />
        {masked !== null && (
          <span className="hear-mask" aria-hidden>
            {masked}
          </span>
        )}
        </span>
        <button type="button" className="hear-send" disabled={!hasText} onMouseDown={(e) => e.preventDefault()} onClick={() => sendNowRef.current()}>
          Say
        </button>
      </div>
      <span className="hear-badge" data-state={badge} role="status" aria-live="polite">
        <span className="hear-dot" aria-hidden />
        {BADGE[badge]}
      </span>
    </div>
  );
}
