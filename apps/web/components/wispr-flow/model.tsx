// The Kid Learner Model (two heads, results against every baseline, H1 to H5, on device, the model card) and the
// Learner Judge (accuracy against the paper's marks, false alarms, misreads caught, the confusion, on-device vs
// cloud, the dictation shortcut). Numbers from kid-model.json, learner-judge.json and wispr-bench.json.
import type { BenchRow, ItemGroup, JudgeMetrics } from "@/lib/learner/content-types";
import { BarList, Confusion, LineChart, type Bar } from "./charts";
import { blob, type WfData } from "./data";
import { ITEM_LABEL, ITEM_ORDER, PROMPTS_LABEL, cap, condLine, nameIds, parity, publicText, setOf, splitLabel, cer, dec, int, ms, nLine, pct, points, systemLabel, systemOf, tone, uniq } from "./fmt";
import { Caption, Empty, Held, Section, Stat, TableView } from "./parts";

const MODEL_CARD = blob("docs/learner/MODEL_CARD.md");

/** The H1 table: English, classes 1 to 3, correct readings; one column per item type and prompts condition. */
function ResultsTable({ data }: { data: WfData }) {
  const { bench, kid } = data;
  const kidRows = kid.asr?.rows ?? [];
  const all: BenchRow[] = [...bench.rows];
  for (const r of kidRows) if (!all.some((x) => x.system === r.system && x.lang === r.lang && x.item === r.item && x.slice === r.slice && x.prompts === r.prompts)) all.push(r);
  // H1 is judged on the full test set only (the Scribe subset is a balanced sample of it)
  const pool = all.filter((r) => r.lang === "en" && r.slice === "class1-3" && setOf(r) === "test");
  const isOurs = (id: string) => systemOf(bench, id)?.kind === "ours" || id === "kid-asr";
  const ours = pool.filter((r) => isOurs(r.system));
  const basis = ours.length ? ours : pool; // until the Kid ASR rows land, the baselines set the columns
  const wanted: ItemGroup[] = ["letters", "CL", "SL", "words", "W"];
  let items = ITEM_ORDER.filter((i) => wanted.includes(i) && basis.some((r) => r.item === i));
  if (items.includes("letters")) items = items.filter((i) => i !== "CL" && i !== "SL");
  if (items.includes("words")) items = items.filter((i) => i !== "W");
  const prompts = (["seen", "unseen"] as const).filter((p) => basis.some((r) => r.prompts === p));
  const promptCols: BenchRow["prompts"][] = prompts.length ? [...prompts] : ["all"];
  const cols = items.flatMap((i) => promptCols.map((p) => ({ item: i, prompts: p })));
  if (!basis.length || !cols.length) {
    return (
      <Empty>
        The results table lands when the Kid ASR head has run on the test children: exact match and character error
        rate on English letters and words read correctly, for new children on seen and on unseen prompts, next to every
        baseline in the same runtime.
      </Empty>
    );
  }
  const order = new Map(bench.systems.map((s, i) => [s.id, i]));
  const systems = uniq(pool.filter((r) => cols.some((c) => c.item === r.item && c.prompts === r.prompts)).map((r) => r.system)).sort(
    (a, b) => (order.get(a) ?? 99) - (order.get(b) ?? 99),
  );
  if (!ours.length) systems.push("kid-asr"); // a "measuring" row until the head has run
  const get = (s: string, c: { item: ItemGroup; prompts: BenchRow["prompts"] }) => pool.find((r) => r.system === s && r.item === c.item && r.prompts === c.prompts);
  const best = cols.map((c) => {
    const vs = systems.map((s) => get(s, c)?.exact).filter((v): v is number => v != null);
    return vs.length ? Math.max(...vs) : null;
  });
  const used = systems.flatMap((s) => cols.map((c) => get(s, c)).filter((r): r is BenchRow => !!r));
  return (
    <figure className="wf-chart">
      <figcaption className="wf-chart-title">
        The Kid ASR head against every baseline
        <span className="wf-chart-sub">
          Exact match on correct readings (CER below it; lower is better).{ours.length ? " The best in each column is marked." : ""}
        </span>
      </figcaption>
      <div className="wf-tv-scroll">
        <p className="wf-swipe" aria-hidden>
          Swipe for numbers →
        </p>
        <table className="wf-table wf-results">
          <thead>
            <tr>
              <th scope="col" className="wf-sticky">
                System
              </th>
              {cols.map((c) => (
                <th key={c.item + c.prompts} scope="col">
                  {ITEM_LABEL[c.item]}
                  <span className="wf-th-sub">{c.prompts === "all" ? "all prompts" : `${c.prompts} prompts`}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {systems.map((s) => {
              const sys = systemOf(bench, s);
              const t = isOurs(s) ? "ours" : tone(sys);
              return (
                <tr key={s} data-tone={t}>
                  <th scope="row" className="wf-sticky">
                    <span className="wf-bar-key" aria-hidden data-tone={t} data-tag={sys?.indicative ? "on" : undefined} />
                    {splitLabel(sys?.label ?? (s === "kid-asr" ? "Kid ASR head (ours)" : s)).name}
                    {sys?.indicative ? <span className="wf-tag">indicative</span> : null}
                    {splitLabel(sys?.label ?? "").detail ? <span className="wf-th-sub">{splitLabel(sys?.label ?? "").detail}</span> : null}
                    {pool.some((r) => r.system === s && /in progress|partial/i.test(r.condition)) ? <span className="wf-tag wf-tag-partial">partial run</span> : null}
                  </th>
                  {cols.map((c, i) => {
                    const r = get(s, c);
                    if (!r && isOurs(s) && !ours.length)
                      return (
                        <td key={i}>
                          <span className="wf-measuring">measuring</span>
                        </td>
                      );
                    if (!r) return <td key={i} className="wf-heat-na">·</td>;
                    // "best" only once our head is in the table: among baselines alone it would crown a partial run
                    const isBest = ours.length > 0 && r.exact != null && best[i] != null && r.exact === best[i];
                    return (
                      <td key={i} data-best={isBest ? "on" : undefined}>
                        <strong>{pct(r.exact) ?? <span className="wf-measuring">measuring</span>}</strong>
                        {isBest ? <span className="wf-best"> best</span> : null}
                        <span className="wf-td-sub">
                          CER {cer(r.cer) ?? "measuring"}, n {int(r.nCorrect)}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Caption>
        {nLine(used)}; n under each cell is the correct readings it was scored on. English, children in classes 1 to 3,
        correct readings only; {promptCols.map((p) => PROMPTS_LABEL[p]).join(" and ")}. {used.length ? condLine(bench, used) : ""}
      </Caption>
    </figure>
  );
}

function Training({ data }: { data: WfData }) {
  const t = data.kid.training;
  const l = data.kid.lora;
  if (!t && !l) return null;
  const facts: [string, string | null][] = [
    ["Base", data.kid.base],
    ["LoRA", l ? `rank ${l.r}, alpha ${l.alpha}, dropout ${l.dropout}, on ${l.targets.join(", ")}` : null],
    ["Trainable parameters", l ? int(l.trainableParams) : null],
    ["Training clips", t ? `${int(t.clips)} from ${int(t.children)} children` : null],
    ["Steps", t ? `${int(t.steps)} (${dec(t.epochs)} ${dec(t.epochs) === "1" ? "epoch" : "epochs"},${dec(t.secondsPerStep)} s a step, ${int(t.minutes)} minutes on this Mac)` : null],
    ["Checkpoint kept", t ? `step ${int(t.bestStep)}, chosen on dev CER` : null],
  ];
  return (
    <div className="wf-two">
      <dl className="wf-facts">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v ?? <span className="wf-measuring">measuring</span>}</dd>
          </div>
        ))}
      </dl>
      {t && t.devCer.length > 1 ? (
        <figure className="wf-chart">
          <figcaption className="wf-chart-title">
            Dev CER while training
            <span className="wf-chart-sub">Character error rate on the dev children, lower is better.</span>
          </figcaption>
          <LineChart
            points={t.devCer.map((p) => ({ x: p.step, y: p.cer }))}
            xLabel="step"
            yLabel="dev CER"
            yFormat={(v) => cer(v) ?? ""}
            highlightX={t.bestStep}
            highlightLabel={`kept: step ${int(t.bestStep)}`}
          />
          <Caption>Dev children only ({int(data.bench.dataset.split?.dev) ?? "measuring"} children); the test children were never looked at before the final evaluation.</Caption>
        </figure>
      ) : null}
    </div>
  );
}

export function KidModel({ data }: { data: WfData }) {
  const { kid } = data;
  const lat = kid.onDevice.latencyMs;
  return (
    <Section
      id="model"
      title="The Kid Learner Model"
      status={kid.status}
      lede={
        <>
          One model, two heads, built on {kid.base} and running on this Mac. The audio of a child&apos;s line never leaves
          the device.
        </>
      }
    >
      <div className="wf-heads" aria-label="How the two heads fit together">
        <div className="wf-head-in">
          <span className="wf-head-k">In</span>
          <strong>His line, as audio</strong>
          <span>and the word he was trying to read</span>
        </div>
        <div className="wf-head-arrow" aria-hidden />
        <div className="wf-head-core">
          <span className="wf-head-k">Shared</span>
          <strong>{kid.base}</strong>
          <span>with LoRA adapters trained on children&apos;s voices</span>
        </div>
        <div className="wf-head-arrow" aria-hidden />
        <div className="wf-head-outs">
          <div className="wf-head-out">
            <span className="wf-head-k">Head 1</span>
            <strong>Kid ASR</strong>
            <span>hears what he meant, so Flow can write it</span>
          </div>
          <div className="wf-head-out" data-judge>
            <span className="wf-head-k">Head 2</span>
            <strong>Learner Judge</strong>
            <span>checks the target word against the audio: correct, close or not yet</span>
          </div>
        </div>
      </div>

      <ResultsTable data={data} />
      <Training data={data} />

      <h3 className="wf-h3">The hypotheses, set before training</h3>
      <p className="wf-p">A result counts only on held-out children. Each one says plainly whether it held.</p>
      <ol className="wf-hyps">
        {kid.hypotheses.map((h) => (
          <li key={h.id} className="wf-hyp" data-held={h.held == null ? "none" : h.held ? "yes" : "no"}>
            <span className="wf-hyp-id">{h.id}</span>
            <div className="wf-hyp-body">
              <p className="wf-hyp-claim">{h.claim}</p>
              <p className="wf-hyp-result">
                {h.result === "not measured yet" ? <span className="wf-measuring">not measured yet</span> : publicText(nameIds(data.bench, h.result))}
              </p>
              {h.id === "H3" && h.held != null ? (
                <p className="wf-hyp-note">The misreads dictation hides are the hardest ones for the judge too: they sound closest to the word.</p>
              ) : null}
            </div>
            <Held held={h.held} />
          </li>
        ))}
      </ol>

      <div className="wf-device">
        <div>
          <h3 className="wf-h3">On device</h3>
          <p className="wf-p">
            The model runs on the stage Mac as a small local service ({kid.onDevice.service}). The browser asks it first;
            only if it is not there does the cloud judge answer. On device, the audio never leaves the Mac; the cloud fallback sends it only to the speech-to-text call that checks it. Nothing is stored.
          </p>
        </div>
        <div className="wf-stats">
          <Stat tone="ours" value={lat ? ms(lat.median) : null} label="median check on this Mac" sub={lat ? <>90th percentile {ms(lat.p90)}</> : undefined} />
          <Stat size="text" value={kid.weights.huggingFace ? "Public" : "On this Mac"} label="where the weights live" sub={<>{/[~/\\]/.test(kid.weights.where) ? "On the stage Mac, outside the repo" : kid.weights.where}. Licence {kid.weights.license}.</>} />
        </div>
      </div>
      <p className="wf-links">
        <a href={MODEL_CARD} target="_blank" rel="noopener noreferrer">
          Read the model card on GitHub
        </a>
        {kid.weights.huggingFace ? (
          <a href={kid.weights.huggingFace} target="_blank" rel="noopener noreferrer">
            The research weights on Hugging Face
          </a>
        ) : null}
      </p>
    </Section>
  );
}

function judgeRows(label: string, m: JudgeMetrics | null | undefined) {
  return [
    label,
    m ? `${int(m.nClips)} clips, ${int(m.nChildren)} children` : "measuring",
    pct(m?.accuracy) ?? "measuring",
    pct(m?.balancedAccuracy) ?? "measuring",
    pct(m?.falseAlarmRate, 1) ?? "measuring",
    pct(m?.misreadCaught) ?? "measuring",
  ];
}

export function Judge({ data }: { data: WfData }) {
  const { bench, kid, judge } = data;
  const h = bench.headline;
  const dev = kid.judge?.test ?? null; // the on-device judge on the test children
  const cloud = judge.metrics.test;
  const sAcc = h.judgeAcc ?? dev?.byItem?.S?.accuracy ?? null;
  const sBal = h.judgeBalancedAcc ?? dev?.byItem?.S?.balancedAccuracy ?? null;
  const marks = [
    { at: h.paperBaseline, label: `paper ${pct(h.paperBaseline)}` },
    { at: h.fieldBar, label: `field use ${pct(h.fieldBar)}` },
  ];
  const sentenceBars: Bar[] = [
    { key: "acc", label: "Accuracy", sub: "English sentences, like the paper's figure", value: sAcc, display: pct(sAcc), tone: "ours" },
    { key: "bal", label: "Balanced accuracy", sub: "the mean of the correct and misread rates", value: sBal, display: pct(sBal), tone: "ours" },
  ];
  const gap = sAcc != null ? h.fieldBar - sAcc : null;
  const shortcut = dev?.shortcut ?? [];
  const shortBars: Bar[] = [
    ...(dev?.balancedAccuracy != null
      ? [{ key: "judge", label: "Learner Judge (on device)", value: dev.balancedAccuracy, display: pct(dev.balancedAccuracy), tone: "ours" as const }]
      : []),
    ...shortcut.map((s) => {
      const sys = systemOf(bench, s.system);
      return {
        key: s.system,
        label: sys?.label ?? s.system,
        sub: "shortcut: his text equals the prompt",
        value: s.balancedAccuracy,
        display: pct(s.balancedAccuracy),
        tone: tone(sys) === "flow" ? ("flow" as const) : ("other" as const),
        tag: sys?.indicative ? "indicative" : undefined,
      };
    }),
  ];

  return (
    <Section
      id="judge"
      title="The Learner Judge"
      status={kid.judge ? kid.status : "placeholder"}
      lede={
        <>
          It reads the audio together with the target word and gives a score, then one of three verdicts. It never tells
          a child he is wrong unless it is sure: in between, the verdict is “close”, and Nani says “phir se bolo”.
        </>
      }
    >
      <figure className="wf-chart">
        <figcaption className="wf-chart-title">
          Held-out children, English sentences
          <span className="wf-chart-sub">Against the dataset paper&apos;s accuracy and the bar it sets for field use.</span>
        </figcaption>
        <BarList label="The judge against the paper's marks" bars={sentenceBars} markers={marks} />
        <Caption>
          {dev?.byItem?.S ? `${int(dev.byItem.S.n)} English sentence clips from ${int(dev.nChildren)} held-out children, the on-device judge. ` : ""}
          {sAcc != null ? `${cap(parity(sAcc - h.paperBaseline))} the paper's ${pct(h.paperBaseline)}; ` : ""}
          the paper&apos;s test set differs from ours, so the comparison is indicative.
          {gap != null ? ` ${gap > 0 ? `${points(gap)} short of` : `${points(-gap)} past`} the ${pct(h.fieldBar)} field bar.` : ""}
          {cloud?.balancedAccuracy != null
            ? ` The live site runs the cloud judge instead: balanced accuracy ${pct(cloud.balancedAccuracy, 1)} on ${int(cloud.nClips)} clips from ${int(cloud.nChildren)} children.`
            : ""}
        </Caption>
      </figure>

      <div className="wf-stats">
        <Stat tone="ours" value={pct(dev?.accuracy)} label="accuracy, every item type" sub={dev ? `${int(dev.nClips)} clips, ${int(dev.nChildren)} children` : undefined} />
        <Stat tone="ours" value={pct(dev?.balancedAccuracy)} label="balanced accuracy" sub={dev ? `${int(dev.nCorrect)} read correctly, ${int(dev.nMisread)} misread` : undefined} />
        <Stat value={pct(dev?.falseAlarmRate, 1)} label="false alarms" sub="correct readings judged “not yet”; kept low on purpose" />
        <Stat value={pct(dev?.misreadCaught)} label="misreads caught" sub="judged “close” or “not yet”" />
      </div>

      <div className="wf-two">
        <figure className="wf-chart">
          <figcaption className="wf-chart-title">
            What the judge said, against the examiner
            <span className="wf-chart-sub">Each row adds up to 100%. Darker is a larger share of the row.</span>
          </figcaption>
          {dev?.confusion?.length ? <Confusion cells={dev.confusion} /> : <Empty>The confusion lands with the judge&apos;s test run.</Empty>}
          <Caption>{dev ? `${int(dev.nClips)} clips, ${int(dev.nChildren)} children; ${dev.condition}.` : "Held-out children; measuring."}</Caption>
        </figure>

        <figure className="wf-chart">
          <figcaption className="wf-chart-title">
            The judge against the dictation shortcut
            <span className="wf-chart-sub">Balanced accuracy. The shortcut flags a misread only when the text differs from the prompt.</span>
          </figcaption>
          {shortBars.length ? <BarList label="Judge against the shortcut" bars={shortBars} /> : <Empty>The shortcut comparison lands with the judge&apos;s test run.</Empty>}
          <Caption>{dev ? `${int(dev.nClips)} clips, ${int(dev.nChildren)} children; ${dev.condition}.` : "Held-out children; measuring."}</Caption>
        </figure>
      </div>

      <h3 className="wf-h3">On device and in the cloud</h3>
      <p className="wf-p">
        The on-device judge is the real one. The cloud judge, trained on {judge.trainedOn || "speech-to-text transcripts"},
        runs inside the Learner Mode API on Vercel as the fallback.
      </p>
      <div className="wf-tv-scroll">
        <table className="wf-table">
          <thead>
            <tr>
              <th scope="col">Judge</th>
              <th scope="col">Test set</th>
              <th scope="col">Accuracy</th>
              <th scope="col">Balanced</th>
              <th scope="col">False alarms</th>
              <th scope="col">Misreads caught</th>
            </tr>
          </thead>
          <tbody>
            {[judgeRows("On device (Kid Learner Model)", dev), judgeRows("Cloud (Scribe transcript features)", cloud)].map((r) => (
              <tr key={r[0]}>
                {r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c === "measuring" ? <span className="wf-measuring">measuring</span> : c}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dev?.byItem ? (
        <TableView
          summary="The on-device judge by item type"
          head={["Item type", "Clips", "Accuracy", "Balanced accuracy"]}
          rows={ITEM_ORDER.filter((i) => dev.byItem?.[i as keyof typeof dev.byItem]).map((i) => {
            const b = dev.byItem![i as keyof typeof dev.byItem]!;
            return [ITEM_LABEL[i], int(b.n), pct(b.accuracy) ?? "measuring", pct(b.balancedAccuracy) ?? "measuring"];
          })}
        />
      ) : null}
      {shortcut.length ? (
        <p className="wf-note">The dictation shortcut uses each system&apos;s plain transcript: {shortcut.map((s) => systemLabel(bench, s.system)).join(", ")}.</p>
      ) : null}
    </Section>
  );
}
