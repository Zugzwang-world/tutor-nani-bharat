"use client";
// The fallback for a chapter: its caption as a card, plus its links. Lane A's stubs use it, so the page is complete
// even if a chapter lane is dropped.
import { BUTTONS, caption, kicker } from "./content";

export function CaptionCard({ n }: { n: number }) {
  return (
    <div className="sty-card sty-caption">
      <p className="sty-kicker">{kicker(n)}</p>
      <p className="sty-caption-line">{caption(n)}</p>
      <ul className="sty-caption-links">
        {(BUTTONS[n] ?? []).map((b) => (
          <li key={b.href + b.text}>
            <a href={b.href} target="_blank" rel="noreferrer">
              {b.text} ↗
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
