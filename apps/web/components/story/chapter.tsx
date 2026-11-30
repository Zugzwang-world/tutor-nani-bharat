"use client";
// One chapter, Indore's layout: a mono kicker, the headline, one sentence and the buttons; then the infographic on the
// left (about 42%) and the live panel on the right. A `wide` chapter puts the infographic above as one row and the live
// panel across the full width. The heading, sentence and buttons come from story.json, so a chapter module only brings
// its Info, its live panel and its "Do it for me" steps.
import { useRef, useState } from "react";
import type { WfData } from "@/components/wispr-flow/data";
import type { ChapterModule } from "./types";
import { BUTTONS, LIVE_BUILD, STORY, kicker } from "./content";
import { LiveFrame } from "./live-frame";
import { PanelBoundary } from "./panel-boundary";

export function Chapter({ n, mod, active, phone, wf }: { n: number; mod: ChapterModule; active: boolean; phone: boolean; wf: WfData }) {
  const c = STORY.chapters[n - 1];
  const frame = useRef<HTMLIFrameElement | null>(null);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const { Info, Live, live, wide, doIt } = mod;
  const stillOnly = phone && live?.frame === "screen";

  async function runStep() {
    if (!doIt?.length || busy) return;
    const el = frame.current;
    if (!el) {
      setNote("The live panel opens when this chapter is in view. Try again in a moment.");
      return;
    }
    const s = doIt[step % doIt.length];
    setBusy(true);
    setNote("");
    try {
      await s.run(el);
      setStep((k) => (k + 1) % doIt.length);
    } catch (e) {
      setNote(`That did not go through: ${e instanceof Error ? e.message : String(e)}. Try it yourself in the panel.`);
    } finally {
      setBusy(false);
    }
  }

  const panel = Live ? (
    <PanelBoundary name={`ch${n}-live`}>
      <Live active={active} wf={wf} />
    </PanelBoundary>
  ) : live ? (
    <PanelBoundary name={`ch${n}-frame`}>
      <LiveFrame spec={live} active={active} phone={phone} onFrame={(el) => (frame.current = el)} />
    </PanelBoundary>
  ) : null;

  const next = doIt?.length ? doIt[step % doIt.length] : null;
  return (
    <section
      id={`ch-${n}`}
      data-ch={n}
      data-active={active ? "true" : "false"}
      className={`sty-ch sty-ch-${n}${wide ? " is-wide" : ""}${panel ? "" : " is-solo"}`}
      aria-labelledby={`ch-${n}-h`}
    >
      <header className="sty-head">
        <p className="sty-kicker">{kicker(n)}</p>
        <h2 id={`ch-${n}-h`}>{c.headline}</h2>
        <p className="sty-sentence">{c.sentence}</p>
        <div className="sty-actions">
          {next && (
            <button
              type="button"
              className="sty-btn is-primary"
              onClick={() => void runStep()}
              disabled={!LIVE_BUILD || busy || stillOnly}
              title={!LIVE_BUILD ? "Do it for me needs the live link" : stillOnly ? "Open it on a larger screen" : undefined}
            >
              {!LIVE_BUILD ? "Do it for me: needs the live link" : busy ? "Doing it…" : `Do it for me: ${next.label}`}
            </button>
          )}
          {(BUTTONS[n] ?? []).map((b) => (
            <a key={b.href + b.text} className="sty-btn" href={b.href} target="_blank" rel="noreferrer">
              {b.text} ↗
            </a>
          ))}
        </div>
        {note && (
          <p className="sty-note" role="status">
            {note}
          </p>
        )}
      </header>
      <div className="sty-body">
        <div className="sty-info">
          <PanelBoundary name={`ch${n}-info`}>
            <Info active={active} wf={wf} />
          </PanelBoundary>
        </div>
        {panel && <div className="sty-live">{panel}</div>}
      </div>
    </section>
  );
}
