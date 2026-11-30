"use client";
// Chapter 2, Meet Nani: four motion cards that advance by themselves (paused while pointed at or focused), with the
// plush Nani beside them. The live panel is the wall in demo mode, cycling its scenes: no keys, no spend.
import { useEffect, useState } from "react";
import type { ChapterModule, InfoProps } from "../types";
import { STORY, still } from "../content";
import { Plush } from "../plush";
import "./ch2.css";

const GLYPHS = ["🎲", "अ→A", "🌙", "❝ ❞"];
const EVERY = 3600;

function Info({ active }: InfoProps) {
  const cards = STORY.slider;
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!active || held) return;
    const t = setTimeout(() => setAt((i) => (i + 1) % cards.length), EVERY);
    return () => clearTimeout(t);
  }, [active, held, at, cards.length]);

  return (
    <div className="sc2" data-active={active ? "true" : "false"}>
      <div className="sc2-nani">
        <Plush size={132} className="sc2-plush" />
        <p className="sc2-says" aria-hidden="true">
          <span key={at}>{cards[at]?.title}</span>
        </p>
      </div>
      <div
        className="sc2-slider"
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
        aria-roledescription="carousel"
        aria-label="How Nani teaches"
      >
        <div className="sc2-track" style={{ transform: `translateX(${-at * 100}%)` }}>
          {cards.map((c, i) => (
            <article key={c.title} className="sc2-card sty-card" aria-hidden={i !== at} data-on={i === at ? "true" : "false"}>
              <span className="sc2-glyph" aria-hidden="true">
                {GLYPHS[i] ?? "★"}
              </span>
              <h3>{c.title}</h3>
              <p>{c.line}</p>
              {active && !held && i === at && <span className="sc2-timer" aria-hidden="true" />}
            </article>
          ))}
        </div>
        <div className="sc2-dots" role="tablist" aria-label="Cards">
          {cards.map((c, i) => (
            <button key={c.title} type="button" role="tab" aria-selected={i === at} aria-label={c.title} onClick={() => setAt(i)} />
          ))}
        </div>
      </div>
      <p>
        <span className="sty-chip" data-tone="honest">
          {STORY.honest.voice}
        </span>
      </p>
    </div>
  );
}

export default {
  Info,
  live: {
    src: "/home-base?demo=1",
    w: 1280,
    h: 720,
    frame: "screen",
    label: "Live: the wall",
    open: [
      { href: "/toy", text: "Open Nani" },
      { href: "/home-base", text: "Open the wall" },
    ],
    still: still(2),
  },
} satisfies ChapterModule;
