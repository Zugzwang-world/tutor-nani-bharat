"use client";
// Chapter 6, "Nani learns": a deck of plates across the full width. Each plate frames an existing /wispr-flow
// section (which keeps its own title and numbers) and adds a number, a chip and a reveal that plays once in view.
// The deck sits inside the same root and CSS that /wispr-flow's view.tsx uses. Words come from
// content/story/story.json; numbers come only from the wispr-flow components. The "How it is built" plate was cut
// first, as the brief allows.
import type { ComponentType, ReactNode } from "react";
import { KidBench } from "@/components/wispr-flow/bench";
import { Guard, Scale } from "@/components/wispr-flow/guard";
import { Hero } from "@/components/wispr-flow/hero";
import { Judge, KidModel } from "@/components/wispr-flow/model";
import { Engine, ForFlow, Notes } from "@/components/wispr-flow/rest";
import type { WfData } from "@/components/wispr-flow/data";
import "@/components/wispr-flow/wispr-flow.css";
import story from "../../../../../content/story/story.json";
import type { ChapterModule, InfoProps } from "../types";
import { useReveal } from "./reveal";
import "./learn.css";

type Words = {
  honest: { users: string };
  links: { text: string; href: string }[];
};
const W = story as unknown as Words;

type Tone = "cloud" | "honest" | "nani";
type PlateDef = { id: string; name: string; chip?: { text: string; tone: Tone }; Body: ComponentType<{ wf: WfData }> };

const MEASURED = { text: "Measured", tone: "cloud" as const };

const PLATES: PlateDef[] = [
  { id: "hero", name: "The three numbers", chip: MEASURED, Body: ({ wf }) => <Hero data={wf} /> },
  { id: "model", name: "The Kid Learner Model", chip: MEASURED, Body: ({ wf }) => <KidModel data={wf} /> },
  { id: "bench", name: "Kid Bench", chip: { text: "Partial run", tone: "honest" }, Body: ({ wf }) => <KidBench data={wf} /> },
  { id: "judge", name: "The judge against the paper", chip: MEASURED, Body: ({ wf }) => <Judge data={wf} /> },
  { id: "guard", name: "Kid Guard", chip: MEASURED, Body: ({ wf }) => <Guard data={wf} /> },
  {
    id: "scale",
    name: "At scale",
    chip: { text: "A replay of a public dataset", tone: "cloud" },
    Body: ({ wf }) => (
      <>
        <Scale data={wf} />
        <Engine />
      </>
    ),
  },
  { id: "flow", name: "What Wispr Flow can ship", Body: ({ wf }) => <ForFlow data={wf} /> },
  { id: "notes", name: "Honest notes", Body: NotesAndClose },
];

const num = (i: number) => String(i + 1).padStart(2, "0");

function NotesAndClose({ wf }: { wf: WfData }) {
  return (
    <>
      <Notes data={wf} />
      <div className="sc6-close">
        <p className="sc6-users">
          <span className="sty-chip" data-tone="honest">
            {W.honest.users}
          </span>
        </p>
        <h3 className="sc6-close-h">A grandma for every child in Bharat</h3>
        <ul className="sc6-links">
          {W.links.map((l) => (
            <li key={l.href}>
              <a href={l.href} target="_blank" rel="noopener noreferrer">
                {l.text}
              </a>
            </li>
          ))}
        </ul>
        <p className="wf-credit sc6-credit">{wf.bench.credit}</p>
      </div>
    </>
  );
}

function Plate({ i, def, children }: { i: number; def: PlateDef; children: ReactNode }) {
  const [ref, seen] = useReveal<HTMLElement>();
  return (
    <section ref={ref} id={`sc6-p-${def.id}`} className={`sc6-plate${seen ? " sc6-on" : ""}`} aria-label={`${num(i)} · ${def.name}`}>
      <header className="sc6-plate-head">
        <span className="sc6-num" aria-hidden>
          {num(i)}
        </span>
        {def.chip ? (
          <span className="sty-chip sc6-chip" data-tone={def.chip.tone}>
            {def.chip.text}
          </span>
        ) : null}
      </header>
      <div className="sc6-plate-body">{children}</div>
    </section>
  );
}

/** The row above the deck: the plates in order, each a jump to its plate. */
function Info() {
  return (
    <nav className="sc6-index" aria-label="The plates">
      <ol>
        {PLATES.map((p, i) => (
          <li key={p.id}>
            <a href={`#sc6-p-${p.id}`}>
              <span className="sc6-num">{num(i)}</span>
              <span className="sc6-index-name">{p.name}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The plates are the panel. */
function Live({ wf }: InfoProps) {
  return (
    <div className="wf-page sc6-deck">
      {PLATES.map((p, i) => (
        <Plate key={p.id} i={i} def={p}>
          <p.Body wf={wf} />
        </Plate>
      ))}
    </div>
  );
}

export default { Info, Live, wide: true } satisfies ChapterModule;
