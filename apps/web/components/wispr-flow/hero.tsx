// The hero (what Learner Mode does, the snap in one picture, three numbers) and "What dictation hides" (the snap
// explained with the bench's own text examples; never audio).
import type { BenchExample } from "@/lib/learner/content-types";
import type { WfData } from "./data";
import { ITEM_LABEL, SET_LABEL, cap, int, parity, pct, setOf, shortName, systemLabel } from "./fmt";
import { Empty, Pending, Section, Stat, Verdict } from "./parts";

export function Hero({ data }: { data: WfData }) {
  const { bench } = data;
  const h = bench.headline;
  const snapSys = shortName(bench, h.snapSystem);
  const snapLabel = systemLabel(bench, h.snapSystem);
  const snapHint = !!h.snapSystem && /keyterm|prompted|hint/i.test(`${h.snapSystem} ${snapLabel}`);
  // the row the headline snap rate comes from: English, all items, the same rate
  const snapRows = bench.rows.filter((r) => r.system === h.snapSystem && r.lang === "en" && r.item === "all");
  const snapRow = snapRows.find((r) => r.snapRate === h.snapRate) ?? snapRows[0];
  const judgeV = h.judgeAcc ?? null;
  const dev = data.kid.judge?.test ?? null;
  const cloud = data.judge.metrics.test;
  const sN = dev?.byItem?.S?.n ?? null;
  return (
    <header className="wf-hero" id="top">
      <div className="wf-wrap">
        <div className="wf-hero-top">
          <p className="wf-hero-from">From Tutor Nani Bharat, for the Wispr Flow team</p>
          <Pending status={bench.status} />
        </div>
        <h1 className="wf-h1">Learner Mode for Wispr Flow</h1>
        <p className="wf-hero-lede">
          Dictation writes the word a child meant. Learner Mode also checks, on device, whether he said it, so a child
          learning English is heard and helped, not just typed for.
        </p>

        <figure className="wf-snap" aria-label="An example of the snap">
          <div className="wf-snap-row">
            <span className="wf-snap-k">On the card</span>
            <span className="wf-snap-w">Moon</span>
          </div>
          <div className="wf-snap-row" data-said>
            <span className="wf-snap-k">Aarav said</span>
            <span className="wf-snap-w">mun</span>
          </div>
          <div className="wf-snap-row" data-flow>
            <span className="wf-snap-k">Dictation wrote</span>
            <span className="wf-snap-w">
              Moon<span className="wf-snap-ok">looks perfect, and hides the gap</span>
            </span>
          </div>
          <div className="wf-snap-row" data-learner>
            <span className="wf-snap-k">Learner Mode</span>
            <span className="wf-snap-w wf-snap-lm">
              <Verdict v="close" />
              <span className="wf-snap-hint">Nani: “Mooon! Mere saath bolo.”</span>
            </span>
          </div>
          <figcaption>The learner moment from the live demo with Nani, as text. No child&apos;s audio is played on this page.</figcaption>
        </figure>

        <div className="wf-stats wf-stats-hero">
          <Stat
            tone={h.snapSystem === "wispr-flow" ? "flow" : undefined}
            value={pct(h.snapRate)}
            label={
              <>
                of misreads written as the word on the card by{" "}
                {snapHint ? <>dictation with the word as a hint ({snapSys})</> : snapSys || "dictation"}
              </>
            }
            sub={
              <>
                {snapRow ? `${int(snapRow.nMisread)} misreads, ${SET_LABEL[setOf(snapRow)]}. ` : ""}
                The mistake is hidden from the child, the parent and the teacher; the Learner Judge does not recover
                these yet (see H3).
              </>
            }
          />
          <Stat
            tone="ours"
            value={pct(judgeV, 1)}
            label={
              <>
                accuracy of the on-device Learner Judge on{sN != null ? ` ${int(sN)}` : ""} English sentences from held-out
                children
              </>
            }
            sub={
              <>
                {judgeV != null ? `${cap(parity(judgeV - h.paperBaseline))} the paper's ${pct(h.paperBaseline)}` : `The paper reached ${pct(h.paperBaseline)}`}{" "}
                (a different test set); field use needs {pct(h.fieldBar)}.
                {dev?.balancedAccuracy != null ? ` On all ${int(dev.nClips)} clips from ${int(dev.nChildren)} children its balanced accuracy is ${pct(dev.balancedAccuracy, 1)}.` : ""}
                {cloud?.balancedAccuracy != null
                  ? ` The live site runs the cloud judge: balanced accuracy ${pct(cloud.balancedAccuracy, 1)} on ${int(cloud.nClips)} clips.`
                  : ""}
              </>
            }
          />
          <Stat
            value={int(h.children)}
            label={<>held-out children tested, in classes 1 to 3</>}
            sub={h.clips != null ? <>{int(h.clips)} clips of them reading English and Hindi aloud</> : <>Clips: measuring</>}
          />
        </div>
      </div>
    </header>
  );
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFC")
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

function ExampleCard({ ex, data }: { ex: BenchExample; data: WfData }) {
  const misread = ex.read === "misread";
  return (
    <article className="wf-ex" data-read={ex.read}>
      <header className="wf-ex-head">
        <span className="wf-ex-target">{ex.target}</span>
        <span className="wf-ex-meta">
          {ITEM_LABEL[ex.item]}, {misread ? "the examiner marked it misread" : "the examiner marked it read correctly"}
        </span>
      </header>
      <ul className="wf-ex-lines">
        {ex.lines.map((l) => {
          const same = norm(l.text) === norm(ex.target);
          return (
            <li key={l.system + l.text}>
              <span className="wf-ex-sys">{systemLabel(data.bench, l.system)}</span>
              <span className="wf-ex-text">“{l.text}”</span>
              {misread && same ? <span className="wf-ex-flag" data-k="snap">snap: the mistake is hidden</span> : null}
              {misread && !same ? <span className="wf-ex-flag" data-k="shows">shows the mistake</span> : null}
            </li>
          );
        })}
      </ul>
      <footer className="wf-ex-foot">
        <span className="wf-ex-sys">Learner Judge</span>
        {ex.judge ? <Verdict v={ex.judge.verdict} score={`score ${pct(ex.judge.score)}`} /> : <span className="wf-measuring">measuring</span>}
      </footer>
    </article>
  );
}

export function Hides({ data }: { data: WfData }) {
  const ex = data.bench.examples;
  return (
    <Section
      id="hides"
      title="What dictation hides"
      status={ex.length ? "measured" : data.bench.status}
      lede={
        <>
          A dictation system is built to write what you meant. For an adult, that is the point. For a child learning
          English it hides the one thing a teacher needs to know: he has not got the word yet. We call it a{" "}
          <strong>snap</strong>: on a word the child misread, the system writes the word on the card.
        </>
      }
    >
      {ex.length ? (
        <div className="wf-ex-grid">
          {ex.slice(0, 6).map((e, i) => (
            <ExampleCard key={`${e.target}-${i}`} ex={e} data={data} />
          ))}
        </div>
      ) : (
        <Empty>
          Text examples from the bench land here: the word on the card, what each system wrote, and the judge&apos;s
          verdict. Only text is shown, never a child&apos;s audio.
        </Empty>
      )}
    </Section>
  );
}
