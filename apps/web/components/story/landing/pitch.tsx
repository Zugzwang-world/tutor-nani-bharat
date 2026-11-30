"use client";
// The one-minute pitch: the hook's three scenes drawn in HTML and CSS (story.json "hook"), then a montage of the five
// chapter stills with their captions. Muted (there is no sound at all), and it plays only while 40% of it is on
// screen. A tap on a dot jumps; the button pauses.
import { useEffect, useRef, useState } from "react";
import { STORY, caption, kicker, still } from "../content";
import { Plush } from "../plush";
import "./pitch.css";

type Scene = { kind: "hook"; i: number; ms: number } | { kind: "still"; n: number; ms: number };
const SCENES: Scene[] = [
  ...STORY.hook.map((h, i) => ({ kind: "hook" as const, i, ms: h.seconds * 1000 })),
  ...[2, 3, 4, 5, 6].map((n) => ({ kind: "still" as const, n, ms: 5000 })),
];
const TOTAL = SCENES.reduce((s, x) => s + x.ms, 0);

export function Pitch({ restart }: { restart: number }) {
  const root = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  const [seen, setSeen] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.intersectionRatio >= 0.4), { threshold: [0, 0.4, 0.6, 1] });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (restart === 0) return;
    setIdx(0);
    setPaused(false);
  }, [restart]);

  const playing = seen && !paused;
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setIdx((i) => (i + 1) % SCENES.length), SCENES[idx].ms);
    return () => clearTimeout(t);
  }, [idx, playing]);

  const s = SCENES[idx];
  return (
    <div ref={root} className="sp" data-playing={playing ? "true" : "false"} aria-label="The one-minute pitch" role="region">
      <div className="sp-stage">
        {SCENES.map((sc, i) => (
          <div key={i} className={`sp-scene sp-${sc.kind}`} data-on={i === idx ? "true" : "false"} aria-hidden={i !== idx}>
            {sc.kind === "hook" ? <Hook i={sc.i} on={i === idx && playing} /> : <Still n={sc.n} />}
          </div>
        ))}
        <span className="sp-progress" aria-hidden="true">
          <i key={`${idx}-${playing}`} style={{ animationDuration: `${s.ms}ms`, animationPlayState: playing ? "running" : "paused" }} />
        </span>
      </div>
      <div className="sp-controls">
        <button type="button" className="sp-play" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play the pitch" : "Pause the pitch"}>
          {paused ? "▶" : "❚❚"}
        </button>
        <ol className="sp-dots">
          {SCENES.map((sc, i) => (
            <li key={i}>
              <button
                type="button"
                aria-label={sc.kind === "hook" ? `Scene ${i + 1}` : `Chapter ${sc.n}`}
                aria-current={i === idx ? "step" : undefined}
                onClick={() => setIdx(i)}
              />
            </li>
          ))}
        </ol>
        <span className="sp-len">{Math.round(TOTAL / 1000)} s · muted</span>
      </div>
    </div>
  );
}

function Hook({ i, on }: { i: number; on: boolean }) {
  const h = STORY.hook[i] as { title?: string; draw?: string; label?: string; bold?: string[] };
  if (h.bold) {
    return (
      <div className="sp-bold">
        <Plush size={150} className="sp-bold-plush" />
        <div>
          {h.bold.map((b, k) => (
            <p key={b} className={`sp-bold-line sp-bold-${k}`}>
              {b}
            </p>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="sp-hook" data-run={on ? "true" : "false"}>
      <div className="sp-hook-draw" aria-hidden="true">
        {i === 0 ? <Feed /> : <Settings />}
      </div>
      <div className="sp-hook-copy">
        <p className="sp-hook-title">{h.title}</p>
        <p className="sp-hook-sub">{h.draw}</p>
        {h.label && (
          <span className="sty-chip" data-tone="honest">
            {h.label}
          </span>
        )}
      </div>
    </div>
  );
}

/** Scene 1: a phone as a feed of grey video tiles that only scrolls; English words drift past. */
function Feed() {
  const words = ["Apple", "Ball", "Cat", "Phonics", "ABC", "Elephant"];
  return (
    <div className="sp-phone">
      <div className="sp-feed">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => (
          <div key={k} className="sp-tile">
            <i />
          </div>
        ))}
      </div>
      {words.map((w, k) => (
        <span key={w} className="sp-word" style={{ top: `${10 + k * 14}%`, animationDelay: `${k * 0.9}s` }}>
          {w}
        </span>
      ))}
      <span className="sp-deaf">🔇</span>
    </div>
  );
}

/** Scene 2: a settings screen. A cursor flips a switch; nothing changes for the child. */
function Settings() {
  return (
    <div className="sp-settings">
      <p className="sp-set-h">Settings</p>
      <div className="sp-set-row">
        <span>Level</span>
        <b>Beginner ▾</b>
      </div>
      <div className="sp-set-row">
        <span>Minutes a day</span>
        <b>20 ▾</b>
      </div>
      <div className="sp-set-row">
        <span>Topics</span>
        <b>Animals ▾</b>
      </div>
      <div className="sp-set-row">
        <span>Autoplay</span>
        <span className="sp-switch">
          <i />
        </span>
      </div>
      <span className="sp-cursor">➤</span>
    </div>
  );
}

function Still({ n }: { n: number }) {
  return (
    <figure className="sp-still">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={still(n)} alt="" loading="lazy" />
      <figcaption>
        <span className="sty-kicker">{kicker(n)}</span>
        <span className="sp-still-cap">{caption(n)}</span>
      </figcaption>
    </figure>
  );
}
