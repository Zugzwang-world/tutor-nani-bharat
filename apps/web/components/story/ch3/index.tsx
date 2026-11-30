"use client";
// Chapter 3, "He speaks": the step trail (story.json trail3) lighting in order while the chapter is in view, the
// honest chips, and the stage as the live panel. "Do it for me" puts each of lines3 into Nani's line box inside the
// same-origin iframe and sends it, the way Flow's paste plus Enter would. Built without keys, it says it needs the live link.
import { useEffect, useState } from "react";
import story from "../../../../../content/story/story.json";
import { hasSupabasePublic } from "@/lib/keys";
import { still } from "../content";
import type { ChapterModule, InfoProps } from "../types";
import { DO_IT_LIVE, NEEDS_LIVE, sendLine } from "./do-it";
import "./ch3.css";

const STEP_MS = 1400;

function Info({ active }: InfoProps) {
  const steps = story.trail3;
  const [lit, setLit] = useState(steps.length);
  useEffect(() => {
    if (!active) return;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    let n = 0;
    const tick = () => {
      // one more step each beat; after the last, hold it for two beats, then start again
      n = n >= steps.length + 2 ? 1 : n + 1;
      setLit(Math.min(n, steps.length));
    };
    tick();
    const id = setInterval(tick, STEP_MS);
    return () => {
      clearInterval(id);
      setLit(steps.length);
    };
  }, [active, steps.length]);

  return (
    <div className="sc3">
      <ol className="sc3-trail" aria-label="From his voice to Nani's answer">
        {steps.map((s, i) => (
          <li key={s.title} className="sc3-step" data-on={i < lit || undefined} data-now={i === lit - 1 || undefined}>
            <span className="sc3-n">{String(i + 1).padStart(2, "0")}</span>
            <b>{s.title}</b>
            <small>{s.line}</small>
          </li>
        ))}
      </ol>
      <div className="sc3-foot">
        <div className="sc3-try" aria-label="Try saying">
          <span className="sty-kicker sc3-try-k">Try saying</span>
          {story.lines3.map((l) => (
            <span key={l} className="sty-chip sc3-line" data-tone="nani">
              {l}
            </span>
          ))}
        </div>
        <div className="sc3-honest">
          <span className="sty-chip" data-tone="honest">
            {story.honest.flow}
          </span>
          <span className="sty-chip" data-tone="honest">
            {story.honest.voice}
          </span>
        </div>
      </div>
    </div>
  );
}

const live = hasSupabasePublic();

export default {
  Info,
  wide: true,
  live: {
    src: "/stage",
    w: 1440,
    h: 900,
    frame: "screen",
    label: "Live: the stage",
    open: [{ href: "/stage", text: "Open the stage" }],
    still: still(3),
  },
  // Built without keys: one step that says it needs the live link (and does nothing).
  doIt: !DO_IT_LIVE
    ? undefined
    : live
      ? story.lines3.map((line) => ({ label: `"${line}"`, run: (frame: HTMLIFrameElement) => sendLine(frame, line) }))
      : [{ label: NEEDS_LIVE, run: () => Promise.reject(new Error(NEEDS_LIVE)) }],
} satisfies ChapterModule;
