"use client";
// Chapter 1, Land. The top fifth: the name, the line, the thread line, the QR, Start, Watch the minute and the first
// five links. Below it, the one-minute pitch (pitch.tsx): the hook's three scenes, then the montage of the stills.
import { useRef, useState } from "react";
import { STORY, kicker } from "../content";
import { Pitch } from "./pitch";
import "./landing.css";

export function Landing({ active, onStart, onTop }: { active: boolean; onStart: () => void; onTop: () => void }) {
  const pitchRef = useRef<HTMLDivElement>(null);
  const [restart, setRestart] = useState(0);
  const c = STORY.chapters[0];
  return (
    <section id="ch-1" data-ch={1} data-active={active ? "true" : "false"} className="sty-ch sty-ch-1 sl" aria-labelledby="ch-1-h">
      <div className="sl-top">
        <div className="sl-copy">
          <p className="sty-kicker">{kicker(1)}</p>
          <h1 id="ch-1-h">{c.headline}</h1>
          <p className="sl-line">{STORY.line}</p>
          <p className="sl-thread">{STORY.thread}</p>
          <div className="sty-actions">
            <button type="button" className="sty-btn is-primary" onClick={onStart}>
              Start
            </button>
            <button
              type="button"
              className="sty-btn"
              onClick={() => {
                setRestart((k) => k + 1);
                pitchRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
            >
              Watch the minute
            </button>
            <button type="button" className="sty-btn is-quiet" onClick={onTop}>
              Start over
            </button>
          </div>
          <ul className="sl-links">
            {STORY.links.slice(0, 5).map((l) => (
              <li key={l.href}>
                <a href={l.href} target="_blank" rel="noreferrer">
                  {l.text} ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
        <figure className="sl-qr">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/story/qr.svg" alt={`QR code for ${STORY.url}`} width={132} height={132} />
          <figcaption>{STORY.url.replace(/^https:\/\//, "")}</figcaption>
        </figure>
      </div>
      <div ref={pitchRef} className="sl-pitch-wrap">
        <Pitch restart={restart} />
      </div>
    </section>
  );
}
