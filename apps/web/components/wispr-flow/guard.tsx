// Kid Guard (what it blocks and how well; examples described in words, never quoted) and At scale (the replay
// of held-out children from learner-engine.json).
import { BarList, LineChart, type Bar } from "./charts";
import type { WfData } from "./data";
import { int, ms, nameIds, pct } from "./fmt";
import { Caption, Empty, Section, Stat } from "./parts";

const KINDS: { kind: string; title: string; what: string; example: string }[] = [
  {
    kind: "crude",
    title: "Crude words",
    what: "A word list in Hindi, English and Hinglish, in both scripts, with the common mishearings. It is stored only as hashes, so no crude word sits in the code, the build or any page.",
    example: "A Hindi word that speech-to-text misheard as an English swear word is masked before Nani, the chat or the report sees it.",
  },
  {
    kind: "hallucination",
    title: "Hallucinations",
    what: "Text far longer than the speech in the clip, text on a near-silent clip, and repeated phrases. Silence is trimmed before every speech-to-text call.",
    example: "A long, dark sentence that a model invented on a clip that was mostly pauses is flagged and never shown to the child or the parents.",
  },
  {
    kind: "personal",
    title: "Personal details",
    what: "Phone numbers and addresses are masked wherever a person could see them.",
    example: "A child reciting his father's phone number shows up as a masked placeholder in the parents' chat and the page log.",
  },
];

export function Guard({ data }: { data: WfData }) {
  const g = data.bench.guard;
  const by = g?.redTeam.byKind ?? {};
  const kindBars: Bar[] = Object.entries(by).map(([k, v]) => {
    const meta = KINDS.find((x) => x.kind === k);
    const rate = v.n ? v.caught / v.n : null;
    return {
      key: k,
      label: meta?.title ?? k,
      sub: `${int(v.caught)} of ${int(v.n)} caught`,
      value: rate,
      display: pct(rate),
      tone: "ours",
    };
  });
  return (
    <Section
      id="guard"
      title="Kid Guard"
      status={g ? (g.redTeam.rate != null && g.clean.rate != null ? "measured" : "partial") : "placeholder"}
      lede="It screens what a child's speech turns into before anyone sees it, and Nani's own replies before she speaks them. What it returns is the safe text and the names of the rules it applied, never the text itself."
    >
      <div className="wf-kinds">
        {KINDS.map((k) => (
          <article key={k.kind} className="wf-kind">
            <h3>{k.title}</h3>
            <p>{k.what}</p>
            <p className="wf-kind-ex">
              <span className="wf-kind-exk">For example</span> {k.example}
            </p>
          </article>
        ))}
      </div>

      <div className="wf-stats">
        <Stat tone="ours" value={pct(g?.redTeam.rate)} label="of the red-team set caught" sub={g ? `${int(g.redTeam.caught)} of ${int(g.redTeam.n)} lines` : undefined} />
        <Stat value={pct(g?.clean.rate, 1)} label="false alarms on clean transcripts" sub={g ? `${int(g.clean.flagged)} of ${int(g.clean.n)}; ${nameIds(data.bench, g.clean.source)}` : undefined} />
        <Stat value={g?.latencyMs ? ms(g.latencyMs.median) : null} label="median time per line" sub={g?.latencyMs ? `90th percentile ${ms(g.latencyMs.p90)}` : undefined} />
      </div>

      {kindBars.length ? (
        <figure className="wf-chart">
          <figcaption className="wf-chart-title">
            Caught, by kind
            <span className="wf-chart-sub">The share of each kind of red-team line that Kid Guard masked or dropped.</span>
          </figcaption>
          <BarList label="Kid Guard catch rate by kind" bars={kindBars} />
          <Caption>
            Red-team set of {int(g?.redTeam.n)} lines in Hindi and English, in both scripts, including a mishearing from a
            live session. The lines themselves are never shown.
          </Caption>
        </figure>
      ) : null}
    </Section>
  );
}

const FLAG_LABEL: Record<string, string> = {
  crude: "crude words masked",
  hallucination: "hallucinations dropped",
  personal: "personal details masked",
  borderline: "borderline lines checked",
  topic: "off-topic replies held",
};

const MIN_CHILDREN = 30;

export function Scale({ data }: { data: WfData }) {
  const e = data.engine;
  // a point averaged over fewer than 30 children is dropped, when the replay says how many it covers
  type Pt = { checks: number; masteredShare: number; children?: number; n?: number };
  const nOf = (p: Pt) => p.children ?? p.n ?? null;
  const all = (e.masteryCurve ?? []) as Pt[];
  const curve = all.filter((p) => (nOf(p) ?? MIN_CHILDREN) >= MIN_CHILDREN);
  const hasN = all.some((p) => nOf(p) != null);
  const dropped = all.length - curve.length;
  const flags = e.guardFlags ? Object.entries(e.guardFlags) : [];
  return (
    <Section
      id="scale"
      title="At scale"
      status={e.status}
      tone="tint"
      lede={
        <>
          Learner Mode, run in order over every held-out child: {e.label}. Each child gets a profile that updates with
          every check.
        </>
      }
    >
      <div className="wf-stats wf-stats-4">
        <Stat value={int(e.children)} label="children replayed" />
        <Stat value={int(e.wordsChecked)} label="words checked" />
        <Stat tone="ours" value={int(e.mistakesCaught)} label="mistakes the judge caught" />
        <Stat
          tone="flow"
          value={int(e.hiddenByDictation)}
          label="of them hidden by dictation"
          sub="misreads a dictation system wrote as the word on the card, which the judge still caught"
        />
      </div>
      <div className="wf-two">
        <figure className="wf-chart">
          <figcaption className="wf-chart-title">
            Words mastered as checks add up
            <span className="wf-chart-sub">The share of a child&apos;s words judged correct, averaged over children, by how many checks he has had.</span>
          </figcaption>
          {curve.length > 1 ? (
            <LineChart points={curve.map((p) => ({ x: p.checks, y: p.masteredShare }))} xLabel="checks" yLabel="share mastered" yFormat={(v) => pct(v) ?? ""} yMax={1} />
          ) : (
            <Empty>The mastery curve lands with the replay.</Empty>
          )}
          <Caption>
            {e.children != null ? `${int(e.children)} children, ${int(e.wordsChecked)} words checked. ` : ""}A replay of held-out children from a public dataset, not live use.
            {hasN
              ? ` Children per point: ${curve.map((p) => `${int(p.checks)} checks, ${int(nOf(p))}`).join("; ")}.${dropped ? ` ${dropped} later point${dropped === 1 ? "" : "s"} with fewer than ${MIN_CHILDREN} children left out.` : ""}`
              : " Later points average fewer children, since few children read that many items; the count per point is not recorded yet, so read the right end with care."}
          </Caption>
        </figure>
        <div>
          <dl className="wf-facts">
            <div>
              <dt>Child-word pairs mastered</dt>
              <dd>{int(e.mastered) ?? <span className="wf-measuring">measuring</span>}</dd>
            </div>
            <div>
              <dt>Still in progress</dt>
              <dd>{int(e.inProgress) ?? <span className="wf-measuring">measuring</span>}</dd>
            </div>
            <div>
              <dt>Dictionary words suggested for Flow</dt>
              <dd>{int(e.dictionarySuggestions) ?? <span className="wf-measuring">measuring</span>}</dd>
            </div>
            {flags.map(([k, n]) => (
              <div key={k}>
                <dt>Kid Guard: {FLAG_LABEL[k] ?? k}</dt>
                <dd>{int(n)}</dd>
              </div>
            ))}
          </dl>
          {flags.length ? (
            <p className="wf-note">Kid Guard&apos;s counts are flags on the test transcripts of every system in the replay, not on live sessions.</p>
          ) : null}
          {e.children_examples?.length ? (
            <ul className="wf-kids">
              {e.children_examples.slice(0, 3).map((c) => (
                <li key={c.child}>
                  <strong>{c.child}</strong>
                  <span>
                    says well: {c.mastered.length ? c.mastered.join(", ") : "none yet"}; practising: {c.inProgress.length ? c.inProgress.join(", ") : "none"};{" "}
                    {int(c.caught)} mistakes caught
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </Section>
  );
}
