"use client";
// The rail: six stops on one line. The stop in view glows marigold, passed stops are filled, a tap jumps there.
// Down the left edge on a desktop; across the top on a phone, with the chapter's name.
import { STORY } from "./content";

export function Rail({ at, onJump }: { at: number; onJump: (n: number) => void }) {
  const cur = STORY.chapters[at - 1];
  return (
    <nav className="sty-rail" aria-label="Chapters">
      <a
        className="sty-rail-brand"
        href="#ch-1"
        onClick={(e) => {
          e.preventDefault();
          onJump(1);
        }}
        aria-label="Tutor Nani Bharat, back to the start"
      >
        <span aria-hidden="true">N</span>
      </a>
      <ol>
        {STORY.chapters.map((c) => {
          const cls = c.n === at ? "is-now" : c.n < at ? "is-done" : undefined;
          return (
            <li key={c.n} className={cls}>
              <button type="button" onClick={() => onJump(c.n)} aria-current={c.n === at ? "step" : undefined} aria-label={`Chapter ${c.n}: ${c.rail}`}>
                <span className="sty-rail-dot" aria-hidden="true" />
                <span className="sty-rail-name">{c.rail}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="sty-rail-now" aria-hidden="true">
        <b>{at}</b> of 6 <span>{cur?.rail}</span>
      </p>
    </nav>
  );
}
