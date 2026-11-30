"use client";
// /wispr-flow: Learner Mode for Wispr Flow. The page passes the committed numbers in; in development only,
// ?fixture swaps in the local design fixture (fixture.ts) so the full-data look can be checked. A production
// build never loads the fixture: the import sits behind a NODE_ENV check that the bundler removes.
import { useEffect, useState } from "react";
import { KidBench } from "./bench";
import type { WfData } from "./data";
import { REPO } from "./data";
import { Guard, Scale } from "./guard";
import { Hero, Hides } from "./hero";
import { Live } from "./live";
import { Judge, KidModel } from "./model";
import { Engine, ForFlow, Notes, WhyNow } from "./rest";
import "./wispr-flow.css";

const NAV: { id: string; label: string }[] = [
  { id: "hides", label: "The snap" },
  { id: "bench", label: "Kid Bench" },
  { id: "model", label: "The model" },
  { id: "judge", label: "The judge" },
  { id: "guard", label: "Kid Guard" },
  { id: "scale", label: "At scale" },
  { id: "engine", label: "Data engine" },
  { id: "live", label: "Live" },
  { id: "for-flow", label: "For Wispr Flow" },
  { id: "notes", label: "Notes" },
];

export function WisprFlowView({ real }: { real: WfData }) {
  const [data, setData] = useState<WfData>(real);

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    if (!new URLSearchParams(window.location.search).has("fixture")) return;
    let dead = false;
    void import("./fixture").then((m) => {
      if (!dead) setData(m.FIXTURE);
    });
    return () => {
      dead = true;
    };
  }, []);

  return (
    <div className="wf-page">
      {data.fixture && (
        <div className="wf-fixture" role="alert">
          Design fixture: made-up numbers for checking the layout. Not results. Remove ?fixture to see the real numbers.
        </div>
      )}
      <nav className="wf-nav" aria-label="Sections">
        <div className="wf-wrap wf-nav-in">
          <a href="#top" className="wf-nav-home">
            Learner Mode
          </a>
          <div className="wf-nav-links">
            {NAV.map((n) => (
              <a key={n.id} href={`#${n.id}`}>
                {n.label}
              </a>
            ))}
          </div>
          <a href="/stage" className="wf-nav-stage">
            The stage
          </a>
        </div>
      </nav>
      <main>
        <Hero data={data} />
        <Hides data={data} />
        <KidBench key={data.fixture ? "fx" : "real"} data={data} />
        <KidModel data={data} />
        <Judge data={data} />
        <Guard data={data} />
        <Scale data={data} />
        <Engine />
        <Live />
        <ForFlow data={data} />
        <WhyNow />
        <Notes data={data} />
      </main>
      <footer className="wf-foot">
        <div className="wf-wrap">
          <p className="wf-credit">{data.bench.credit}</p>
          <p className="wf-foot-links">
            <a href={REPO} target="_blank" rel="noopener noreferrer">
              Tutor Nani Bharat on GitHub
            </a>
            <a href="/stage">The live demo with Nani</a>
          </p>
        </div>
      </footer>
    </div>
  );
}
