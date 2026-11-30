"use client";
// The frame: the rail, chapter 1 (the landing and its one-minute pitch) and chapters 2 to 6, which chapter is in view
// (the one crossing the middle of the screen), and ?chapter=N. Each chapter folder's index.tsx is a ChapterModule;
// lanes B and C replace the stubs in ch3, ch4, ch5 and learn.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { WfData } from "@/components/wispr-flow/data";
import type { ChapterModule } from "./types";
import { STORY, external } from "./content";
import { Rail } from "./rail";
import { Chapter } from "./chapter";
import { Landing } from "./landing/landing";
import ch2 from "./ch2";
import ch3 from "./ch3";
import ch4 from "./ch4";
import ch5 from "./ch5";
import ch6 from "./learn";
import "./story.css";

const MODULES: [number, ChapterModule][] = [
  [2, ch2],
  [3, ch3],
  [4, ch4],
  [5, ch5],
  [6, ch6],
];

const PHONE_Q = "(max-width: 767px)";
function usePhone(): boolean {
  const [phone, setPhone] = useState(() => matchMedia(PHONE_Q).matches);
  useEffect(() => {
    const m = matchMedia(PHONE_Q);
    const on = () => setPhone(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return phone;
}

function askedChapter(): number | null {
  const v = Number(new URLSearchParams(location.search).get("chapter"));
  return Number.isInteger(v) && v >= 1 && v <= 6 ? v : null;
}

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function StoryApp({ wf }: { wf: WfData }) {
  const phone = usePhone();
  const asked = useMemo(askedChapter, []);
  const [current, setCurrent] = useState(asked ?? 1);

  useEffect(() => {
    const secs = [...document.querySelectorAll<HTMLElement>(".sty-ch")];
    const mid = new IntersectionObserver(
      (es) => {
        for (const e of es) if (e.isIntersecting) setCurrent(Number(e.target.getAttribute("data-ch")));
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    secs.forEach((s) => mid.observe(s));
    return () => mid.disconnect();
  }, []);

  const go = useCallback((n: number) => {
    const k = Math.max(1, Math.min(6, n));
    const el = document.getElementById(`ch-${k}`);
    el?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
  }, []);

  // ?chapter=N: jump there once the page has its layout, and again after panels and fonts settle.
  useEffect(() => {
    if (!asked) return;
    const j = () => document.getElementById(`ch-${asked}`)?.scrollIntoView({ behavior: "auto", block: "start" });
    j();
    const t1 = setTimeout(j, 350);
    const t2 = setTimeout(j, 1000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [asked]);

  return (
    <div className="sty">
      <Rail at={current} onJump={go} />
      <main className="sty-main">
        <Landing active={current === 1} onStart={() => go(2)} onTop={() => go(1)} />
        {MODULES.map(([n, mod]) => (
          <Chapter key={n} n={n} mod={mod} active={current === n} phone={phone} wf={wf} />
        ))}
        <footer className="sty-foot">
          <p className="sty-foot-line">{STORY.line}</p>
          <ul className="sty-links">
            {STORY.links.map((l) => (
              <li key={l.href}>
                <a href={l.href} target="_blank" rel="noreferrer">
                  {l.text}
                  {external(l.href) ? " ↗" : ""}
                </a>
              </li>
            ))}
          </ul>
          <p className="sty-foot-honest">
            {STORY.honest.voice} {STORY.honest.users}
          </p>
          <button type="button" className="sty-btn" onClick={() => go(1)}>
            Start over
          </button>
        </footer>
      </main>
    </div>
  );
}
