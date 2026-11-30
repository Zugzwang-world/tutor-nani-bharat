// The data engine diagram, what Wispr Flow can ship (with the API card and downloads), why kids and why now, and
// the honest notes.
import { blob, type WfData } from "./data";
import { hasFlowSample, int } from "./fmt";
import { Section } from "./parts";
import { FLOW_TERMS, WHY_NOW } from "./why-now";

function Loop({ title, steps, who }: { title: string; steps: { k: string; t: string }[]; who: "child" | "all" }) {
  return (
    <figure className="wf-loop" data-who={who}>
      <figcaption>{title}</figcaption>
      <div className="wf-loop-grid">
        <div className="wf-loop-ring" aria-hidden>
          <span className="wf-loop-spin">
            <span className="wf-loop-dot" />
          </span>
        </div>
        <ol>
          {steps.map((s, i) => (
            <li key={s.k} data-pos={i}>
              <strong>{s.k}</strong>
              <span>{s.t}</span>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}

export function Engine() {
  return (
    <Section
      id="engine"
      title="The data engine"
      lede="Two loops. Each child's checks make his own Learner Mode better the next day, and the checks of all children, with a parent's consent, make the model better for everyone."
    >
      <div className="wf-loops">
        <Loop
          who="child"
          title="For one child, every day"
          steps={[
            { k: "He reads a word", t: "to Nani, and Flow writes it" },
            { k: "Learner Mode checks it", t: "against the audio: correct, close or not yet" },
            { k: "His profile updates", t: "words he says well, words in progress, how he says them" },
            { k: "The next turn uses it", t: "Nani practises his words in progress; Flow's Dictionary gets his words" },
          ]}
        />
        <div className="wf-loops-link" aria-hidden>
          <span>anonymised counts, with a parent&apos;s consent</span>
        </div>
        <Loop
          who="all"
          title="Across all children"
          steps={[
            { k: "Consented checks", t: "from many children, held by their parents" },
            { k: "Kid Bench re-measures", t: "the snap rate, the judge and Kid Guard" },
            { k: "Flow retrains", t: "its own Kid Learner Model with the recipe" },
            { k: "Every child gains", t: "a Learner Mode that hears children better" },
          ]}
        />
      </div>
    </Section>
  );
}

const SHIP: { t: string; d: string }[] = [
  { t: "A Learner Mode switch", d: "Alongside the text, Flow returns what he said, what he meant and the gap between them." },
  {
    t: "A child's profile under a parent's account",
    d: "Today Flow's terms keep children off their own accounts (13 in the US, 16 elsewhere; the business agreement excludes under-13s). Learner Mode is built for a profile a parent holds, a change Flow would make to its terms.",
  },
  { t: "Child defaults", d: "“Improve the model for everyone” off (the setting once called Privacy Mode), and the judge on device." },
  { t: "Per-child dictionary context", d: "His own words go with each turn, so Flow hears his names and his words." },
  { t: "Kid Guard as post-processing", d: "Crude words, hallucinations and personal details are screened before any text is shown." },
  {
    t: "The recipe and the data engine",
    d: "Flow trains its own Kid Learner Model on consented data from parents. Our weights prove the recipe on public research data under a non-commercial licence.",
  },
];

const DOWNLOADS: { label: string; path: string; what: string }[] = [
  { label: "wispr-bench.json", path: "content/wispr-bench.json", what: "every Kid Bench number, the systems, the text examples and Kid Guard's metrics" },
  { label: "kid-model.json", path: "content/kid-model.json", what: "the Kid Learner Model: base, LoRA, training, both heads, H1 to H5" },
  { label: "learner-judge.json", path: "content/learner-judge.json", what: "the cloud judge: features, scaler, weights, thresholds and metrics" },
  { label: "learner-engine.json", path: "content/learner-engine.json", what: "the replay of the held-out children" },
  { label: "dictionary.csv", path: "docs/wispr/dictionary.csv", what: "the kid words for Flow's Dictionary" },
  { label: "MODEL_CARD.md", path: "docs/learner/MODEL_CARD.md", what: "the model card: data, split, metrics, limits" },
];

export function ForFlow({ data }: { data: WfData }) {
  return (
    <Section
      id="for-flow"
      title="For Wispr Flow"
      tone="tint"
      lede="What Flow can ship, and how. Nani is the first app built on it."
    >
      <ul className="wf-ship">
        {SHIP.map((s) => (
          <li key={s.t}>
            <strong>{s.t}</strong>
            <span>{s.d}</span>
          </li>
        ))}
      </ul>

      <div className="wf-two">
        <div className="wf-api" aria-label="The Learner Mode API">
          <div className="wf-api-head">
            <span className="wf-api-verb">POST</span> <code>/api/learner</code>
            <span className="wf-api-alt">
              or on device: <code>{data.kid.onDevice.service}</code>
            </span>
          </div>
          <pre className="wf-code">{`multipart/form-data
  audio     16 kHz mono WAV or WebM (never stored)
  flowText  what Flow wrote
  targets   optional: JSON array of words to check
  item      optional: CL | SL | W | S | L | WD
  lang      en | hi | auto
  child     the child's id

→ LearnerResult
{
  verbatim:   string          // what he said, no keyterms, guarded
  intended:   string          // what Flow wrote, guarded
  checks: [{
    target:   string
    verdict:  "correct" | "close" | "wrong"
    score:    number          // 0..1
    heard:    string
    snap:     boolean         // Flow wrote the target; he did not say it
    hint:     string          // one line for the app, e.g. "oo lamba: Mooon"
  }]
  dictionary: string[]        // words to add to Flow's Dictionary
  engine:     "on-device" | "cloud"
  guard:      { flags: [{ kind, detail }] }
  ms:         number
}`}</pre>
        </div>
        <div>
          <h3 className="wf-h3">Downloads</h3>
          <ul className="wf-downloads">
            {DOWNLOADS.map((d) => (
              <li key={d.path}>
                <a href={blob(d.path)} target="_blank" rel="noopener noreferrer">
                  {d.label}
                </a>
                <span>{d.what}</span>
              </li>
            ))}
          </ul>
          <p className="wf-note">
            One command reruns everything from the manifest to these files: <code>{data.bench.command}</code>
          </p>
        </div>
      </div>
    </Section>
  );
}

export function WhyNow() {
  return (
    <Section id="why" title="Why kids, why now" lede="India's children meet English through their home language, by voice, long before they type.">
      <div className="wf-why">
        {WHY_NOW.map((f) => (
          <article key={f.figure} className="wf-why-item">
            <div className="wf-why-fig">{f.figure}</div>
            <p>{f.text}</p>
            <a href={f.url} target="_blank" rel="noopener noreferrer" className="wf-src">
              {f.source}
            </a>
          </article>
        ))}
      </div>
      <p className="wf-note">The three figures above come from search excerpts of the pages linked, checked on 28 Nov 2026.</p>
      <p className="wf-p wf-terms">
        {FLOW_TERMS.text}{" "}
        {FLOW_TERMS.sources.map((s, i) => (
          <span key={s.url}>
            {i ? ", " : "Sources: "}
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="wf-src">
              {s.label}
            </a>
          </span>
        ))}
        , checked on 30 Nov 2026.
      </p>
    </Section>
  );
}

export function Notes({ data }: { data: WfData }) {
  const flow = data.bench.rows.find((r) => data.bench.systems.find((s) => s.id === r.system)?.indicative);
  return (
    <Section id="notes" title="Honest notes">
      <ul className="wf-notes">
        <li>This is a research prototype built for a hackathon, not a shipped product.</li>
        {hasFlowSample(data.bench) ? (
          <li>
            The Wispr Flow numbers are indicative: {flow ? `a sample of ${int(flow.nClips)} clips` : "a small sample of clips"} played through
            the Mac&apos;s speakers into Flow, set to Hinglish, not Flow&apos;s own pipeline.
          </li>
        ) : (
          <li>
            The Wispr Flow sample was not run in this round. When it runs, its numbers are indicative: test clips played through the
            Mac&apos;s speakers into Flow, set to Hinglish, not Flow&apos;s own pipeline.
          </li>
        )}
        <li>
          The clips come from a public dataset of Indian children reading aloud. The children are anonymised, and their
          audio is never played on any page.
        </li>
        <li>
          Classes 1 to 3 stand in for ages 5 to 8: the dataset&apos;s age field is unreliable, so no exact ages are
          claimed.
        </li>
        <li>
          The weights are a research demo under {data.kid.weights.license} and stay on the stage Mac. Wispr Flow would
          retrain with the recipe on its own consented data.
        </li>
        <li>The paper&apos;s accuracy comes from a different test set, so the comparison with it is indicative.</li>
        <li>No session audio is stored: Learner Mode keeps text and verdicts only.</li>
      </ul>
    </Section>
  );
}
