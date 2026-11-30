"use client";
// Chapter 5, "Parents guide": the family tree in motion (after Indore's OpsTree, drawn in HTML and CSS). The parents'
// chat on top; under it Nani (persona.md) and the four agents with their files; then Nani and the wall. One button per
// flow in story.json flows5: the parent's bubble blinks, a pulse runs down the tree to the agent that owns it, on to
// Nani and the wall, and the flow's "then" shows as the caption. The buttons only animate; they never send anything.
// The live panel is the parents' chat at phone size; "Do it for me" taps the water line in it and sends it.
import { useEffect, useState } from "react";
import story from "../../../../../content/story/story.json";
import { hasSupabasePublic } from "@/lib/keys";
import type { ChapterModule, InfoProps } from "../types";
import { DO_IT_LIVE, NEEDS_LIVE, tapChatLine } from "../ch3/do-it";
import "./ch5.css";

const CYCLE_MS = 5200;

function Info({ active }: InfoProps) {
  const flows = story.flows5;
  const [sel, setSel] = useState(0);
  const [beat, setBeat] = useState(0); // restarts the pulse
  const [held, setHeld] = useState(false); // a tap holds the choice; the cycle stops

  useEffect(() => {
    if (!active || held) return;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const id = setInterval(() => {
      setSel((s) => (s + 1) % flows.length);
      setBeat((b) => b + 1);
    }, CYCLE_MS);
    return () => clearInterval(id);
  }, [active, held, flows.length]);

  const f = flows[sel];
  const who = f.agent === "Lessons" || f.agent === "Memory" ? "Papa" : "Mumma";
  const pick = (i: number) => {
    setSel(i);
    setBeat((b) => b + 1);
    setHeld(true);
  };

  return (
    <div className="sc5" data-active={active || undefined}>
      <div className="sc5-tree" key={beat}>
        <div className="sc5-chat">
          <span className="sc5-chat-k">Parents&apos; chat · Mumma, Papa</span>
          <span className="sc5-bubble">
            <b>{who}</b> {f.say}
          </span>
        </div>
        <span className="sc5-wire sc5-w1" aria-hidden>
          <i />
        </span>
        <div className="sc5-mid">
          <div className="sc5-node sc5-nani">
            <span className="sc5-ic" aria-hidden>
              👵
            </span>
            <b>Nani</b>
            <small>persona.md</small>
          </div>
          <ul className="sc5-agents">
            {flows.map((a, i) => (
              <li key={a.agent} className="sc5-node sc5-agent" data-on={i === sel || undefined}>
                <span className="sc5-ic" aria-hidden>
                  {a.emoji}
                </span>
                <b>{a.agent}</b>
                <small>{a.file}</small>
              </li>
            ))}
          </ul>
        </div>
        <span className="sc5-wire sc5-w2" aria-hidden>
          <i />
        </span>
        <div className="sc5-low">
          <div className="sc5-node sc5-out">
            <span className="sc5-ic" aria-hidden>
              🔊
            </span>
            <b>Nani</b>
            <small>her next turn</small>
          </div>
          <span className="sc5-arrow" aria-hidden>
            →
          </span>
          <div className="sc5-node sc5-out">
            <span className="sc5-ic" aria-hidden>
              🖼️
            </span>
            <b>The wall</b>
            <small>shows it</small>
          </div>
        </div>
        <p className="sc5-then" aria-live="polite">
          {f.then}
        </p>
      </div>
      <div className="sc5-pick" role="group" aria-label="Play one flow">
        {flows.map((a, i) => (
          <button key={a.agent} type="button" className="sc5-btn" aria-pressed={i === sel} onClick={() => pick(i)}>
            <span aria-hidden>{a.emoji}</span> {a.agent}
          </button>
        ))}
      </div>
      <span className="sty-chip sc5-honest" data-tone="honest">
        {story.honest.report}
      </span>
    </div>
  );
}

const live = hasSupabasePublic();
const water = story.flows5[0].say;

export default {
  Info,
  live: {
    src: "/",
    w: 390,
    h: 844,
    frame: "phone",
    label: "Live: the parents' chat",
    open: [
      { href: "/", text: "Open the parents' chat" },
      { href: "/stage", text: "Open the report (the stage, then 📈)" },
    ],
  },
  doIt: DO_IT_LIVE
    ? [
        {
          label: live ? "Do it for me: the water line" : `Do it for me: ${NEEDS_LIVE}`,
          run: (frame: HTMLIFrameElement) => (live ? tapChatLine(frame, water) : Promise.reject(new Error(NEEDS_LIVE))),
        },
      ]
    : undefined,
} satisfies ChapterModule;
