"use client";
// Chapter 4, "What Flow hides". Left: the step trail (story.json trail4), six steps lighting in order on a timer
// while the chapter is in view, with the honest note about the judge. Right, a native live panel: the "What
// dictation hides" examples and the live strip from /wispr-flow, inside the same root and CSS that view.tsx uses.
// Every word comes from content/story/story.json and every number from the wispr-flow components.
import { useEffect, useState } from "react";
import { Hides } from "@/components/wispr-flow/hero";
import { Live as LiveStrip } from "@/components/wispr-flow/live";
import "@/components/wispr-flow/wispr-flow.css";
import story from "../../../../../content/story/story.json";
import type { ChapterModule, InfoProps } from "../types";
import "./ch4.css";

type Step = { title: string; line: string };
const TRAIL = (story as unknown as { trail4: Step[] }).trail4;
const JUDGE = (story as unknown as { honest: { judge: string } }).honest.judge;

const STEP_MS = 1500;
const HOLD_MS = 3200;

function reduced() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Info({ active }: InfoProps) {
  // step = how many steps are lit; the last lit one is "now". Reduced motion, or not in view: all lit.
  const [step, setStep] = useState(TRAIL.length);

  useEffect(() => {
    if (!active || reduced()) {
      setStep(TRAIL.length);
      return;
    }
    let n = 1;
    setStep(1);
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      n = n >= TRAIL.length ? 1 : n + 1;
      setStep(n);
      t = setTimeout(tick, n >= TRAIL.length ? HOLD_MS : STEP_MS);
    };
    t = setTimeout(tick, STEP_MS);
    return () => clearTimeout(t);
  }, [active]);

  return (
    <div className="sc4-info">
      <ol className="sc4-trail" aria-label="What happens when he says mun">
        {TRAIL.map((s, i) => {
          const state = i < step - 1 ? "done" : i === step - 1 ? "now" : "next";
          return (
            <li key={s.title} className="sc4-step" data-state={state} data-side={i === 1 ? "flow" : i === 2 ? "cloud" : "nani"}>
              <span className="sc4-n" aria-hidden>
                {i + 1}
              </span>
              <span className="sc4-tx">
                <b>{s.title}</b>
                <small>{s.line}</small>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="sc4-chips">
        <span className="sty-chip sc4-chip" data-tone="honest">
          {JUDGE}
        </span>
      </p>
      <p className="sc4-links">
        <a className="sc4-btn" data-primary="" href="/wispr-flow" target="_blank" rel="noopener noreferrer">
          Open Learner Mode
        </a>
        <a className="sc4-btn" href="/stage?shadow=1" target="_blank" rel="noopener noreferrer">
          Try it on the stage
        </a>
      </p>
    </div>
  );
}

function Live({ wf }: InfoProps) {
  return (
    <div className="wf-page sc4-live">
      <Hides data={wf} />
      <LiveStrip />
    </div>
  );
}

export default { Info, Live } satisfies ChapterModule;
