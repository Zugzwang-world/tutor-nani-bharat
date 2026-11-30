"use client";
// Kid Bench: every system on the held-out children, by language, item type, slice and prompts, from
// wispr-bench.json's rows. The filters sit in one row above the charts and scope all three.
import { useMemo, useState } from "react";
import type { BenchRow, ItemGroup } from "@/lib/learner/content-types";
import type { WfData } from "./data";
import { BarList, Heat, Seg, type Bar } from "./charts";
import {
  ITEM_LABEL,
  ITEM_ORDER,
  LANG_LABEL,
  PROMPTS_LABEL,
  SET_LABEL,
  SET_ORDER,
  SLICE_LABEL,
  type ClipSet,
  condLine,
  setOf,
  splitLabel,
  shareMax,
  cer,
  dec,
  dedupeItems,
  hasFlowSample,
  int,
  matches,
  ms,
  nLine,
  pct,
  systemOf,
  tone,
  uniq,
} from "./fmt";
import { Caption, Empty, Section, TableView } from "./parts";

const SLICES: BenchRow["slice"][] = ["class1-3", "all"];
const PROMPTS: BenchRow["prompts"][] = ["all", "seen", "unseen"];

function pick<T>(order: T[], have: T[], fallback?: T): T | undefined {
  return order.find((x) => have.includes(x)) ?? have[0] ?? fallback;
}

export function KidBench({ data }: { data: WfData }) {
  const { bench } = data;
  const rows = bench.rows;
  const langs = uniq(rows.map((r) => r.lang)).sort((a) => (a === "en" ? -1 : 1));
  const [lang, setLang] = useState<BenchRow["lang"]>(langs[0] ?? "en");
  const inLangAll = rows.filter((r) => r.lang === lang);
  // the clip set: systems are compared only on the same clips; the Flow sample rides along as an indicative bar
  const sysCount = (s: ClipSet) => uniq(inLangAll.filter((r) => setOf(r) === s).map((r) => r.system)).length;
  const sets = SET_ORDER.filter((s) => sysCount(s) > 0).sort((a, b) => sysCount(b) - sysCount(a));
  const [setSel, setSet] = useState<ClipSet | undefined>(undefined);
  const clipSet = setSel && sets.includes(setSel) ? setSel : (sets[0] ?? "test");
  const flowRows = inLangAll.filter((r) => setOf(r) === "flow");
  const inLang = inLangAll.filter((r) => setOf(r) === clipSet);
  const slices = SLICES.filter((s) => inLang.some((r) => r.slice === s));
  const [sliceSel, setSlice] = useState<BenchRow["slice"] | undefined>(undefined);
  const slice = sliceSel && slices.includes(sliceSel) ? sliceSel : pick(SLICES, slices, "class1-3")!;
  const inSlice = inLang.filter((r) => r.slice === slice);
  const promptsHave = PROMPTS.filter((p) => inSlice.some((r) => r.prompts === p));
  const [promptsSel, setPrompts] = useState<BenchRow["prompts"] | undefined>(undefined);
  const prompts = promptsSel && promptsHave.includes(promptsSel) ? promptsSel : pick(PROMPTS, promptsHave, "all")!;
  const scoped = inSlice.filter((r) => r.prompts === prompts);
  const itemsHave = dedupeItems(ITEM_ORDER.filter((i) => scoped.some((r) => r.item === i)));
  const [itemSel, setItem] = useState<ItemGroup | undefined>(undefined);
  const item = itemSel && itemsHave.includes(itemSel) ? itemSel : pick(ITEM_ORDER, itemsHave, "all")!;
  const flowCut = flowRows.find((r) => r.item === item);
  const cut = [...scoped.filter((r) => r.item === item), ...(flowCut ? [flowCut] : [])];

  // systems in the file's order; a system with no row in this cut is left out
  const order = useMemo(() => new Map(bench.systems.map((s, i) => [s.id, i])), [bench.systems]);
  const sorted = [...cut].sort((a, b) => (order.get(a.system) ?? 99) - (order.get(b.system) ?? 99));
  const snapMax = shareMax(sorted.map((r) => r.snapRate));
  const oursSnap = sorted.find((r) => tone(systemOf(bench, r.system)) === "ours")?.snapRate ?? null;
  const baseSnap = sorted.find((r) => r.system.startsWith("whisper-") && r.system.endsWith("-hf"))?.snapRate ?? null;
  const oursSnapsMore = oursSnap != null && baseSnap != null && oursSnap > baseSnap;

  const tipFor = (r: BenchRow) => (
    <>
      <span>
        {int(r.nClips)} clips, {int(r.nChildren)} children ({int(r.nCorrect)} read correctly, {int(r.nMisread)} misread)
      </span>
      <span>{r.condition}</span>
    </>
  );
  const barsOf = (metric: (r: BenchRow) => number | null): Bar[] =>
    sorted.map((r) => {
      const s = systemOf(bench, r.system);
      const l = splitLabel(s?.label ?? r.system);
      return {
        key: r.system,
        label: l.name,
        sub: l.detail ?? s?.runtime,
        value: metric(r),
        display: pct(metric(r)),
        tone: tone(s),
        tag: s?.indicative ? "indicative" : undefined,
        tip: tipFor(r),
      };
    });

  const main = cut.filter((r) => setOf(r) !== "flow");
  const flowRow = cut.find((r) => setOf(r) === "flow" || systemOf(bench, r.system)?.indicative);
  const captionTail = (
    <>
      {nLine(main)}. {LANG_LABEL[lang]} {ITEM_LABEL[item]}, {SLICE_LABEL[slice]}, {PROMPTS_LABEL[prompts]}.
      {main.length ? ` ${condLine(bench, main)}` : ""}
      {flowRow ? ` Wispr Flow is indicative, on its own sample: ${int(flowRow.nClips)} clips, ${int(flowRow.nChildren)} children.` : ""}
    </>
  );

  // the heat table: systems by item type in this language, slice and prompts
  const heatItems = itemsHave.filter((i) => i !== "all");
  const heatSystems = uniq(scoped.map((r) => r.system)).sort((a, b) => (order.get(a) ?? 99) - (order.get(b) ?? 99));
  const [heatMetric, setHeatMetric] = useState<"exact" | "snap">("exact");
  const heatSnapMax = shareMax(scoped.filter((r) => r.item !== "all").map((r) => r.snapRate));

  const isHindi = lang === "hi";

  if (!rows.length) {
    return (
      <Section
        id="bench"
        title="Kid Bench"
        status={bench.status}
        lede="Real Indian children reading English letters, first words and sentences, and Hindi letters and words: every system on the same held-out children."
      >
        <Empty>
          The bench is still running. Charts appear here as each system finishes, with the number of clips, the number
          of children and the test condition under each: OpenAI Whisper small (two runtimes, and prompted with the
          item), the Vaani Hindi Whisper, ElevenLabs Scribe with and without the item as a keyterm, our Kid ASR head,
          and an indicative Wispr Flow sample.
        </Empty>
        <FlowPending data={data} />
      </Section>
    );
  }

  return (
    <Section
      id="bench"
      title="Kid Bench"
      status={bench.status}
      lede="Real Indian children reading English letters, first words and sentences, and Hindi letters and words: every system on the same held-out children, none of whom the model trained on."
    >
      <div className="wf-filters">
        <Seg label="Language" value={lang} options={langs.map((l) => ({ v: l, label: LANG_LABEL[l] }))} onChange={setLang} />
        <Seg label="Clips" value={clipSet} options={sets.map((s) => ({ v: s, label: SET_LABEL[s] }))} onChange={setSet} />
        <Seg label="Children" value={slice} options={slices.map((s) => ({ v: s, label: s === "class1-3" ? "classes 1 to 3" : "all held-out" }))} onChange={setSlice} />
        <Seg label="Prompts" value={prompts} options={promptsHave.map((p) => ({ v: p, label: p === "all" ? "all" : p }))} onChange={setPrompts} />
        <Seg label="Items" value={item} options={itemsHave.map((i) => ({ v: i, label: ITEM_LABEL[i] }))} onChange={setItem} />
      </div>

      <div className="wf-chart-pair">
        <figure className="wf-chart">
          <figcaption className="wf-chart-title">
            Exact match on correct readings, {SET_LABEL[clipSet]}
            <span className="wf-chart-sub">Higher is better: he read it right, and the system wrote it right.</span>
          </figcaption>
          {sorted.length ? <BarList label="Exact match by system" bars={barsOf((r) => r.exact)} /> : <Empty>No system has run on this cut yet.</Empty>}
          <Caption>{captionTail}</Caption>
        </figure>

        <figure className="wf-chart">
          <figcaption className="wf-chart-title">
            Snap rate on misreads, {SET_LABEL[clipSet]}
            <span className="wf-chart-sub">
              Lower is better for a learner: the share of misreads written as the word on the card.
              {snapMax < 1 ? ` Bars run from 0 to ${pct(snapMax)}.` : ""}
              {oursSnapsMore
                ? " Our Kid ASR head snaps more than base Whisper: fine-tuning on correct readings teaches it to write the word he meant. That is why the Learner Judge exists."
                : ""}
            </span>
          </figcaption>
          {sorted.length ? <BarList label="Snap rate by system" bars={barsOf((r) => r.snapRate)} max={snapMax} /> : <Empty>No system has run on this cut yet.</Empty>}
          <Caption>{captionTail}</Caption>
        </figure>
      </div>

      {heatItems.length > 1 && heatSystems.length > 0 && (
        <figure className="wf-chart">
          <figcaption className="wf-chart-title">
            By item type
            <span className="wf-chart-sub">
              {heatMetric === "exact"
                ? "Exact match on correct readings; darker is higher."
                : `Snap rate on misreads; darker hides more mistakes (the darkest is ${pct(heatSnapMax)}).`}
            </span>
          </figcaption>
          <div className="wf-filters wf-filters-inline">
            <Seg
              label="Show"
              value={heatMetric}
              options={[
                { v: "exact", label: "exact match" },
                { v: "snap", label: "snap rate" },
              ]}
              onChange={setHeatMetric}
            />
          </div>
          <Heat
            corner="System"
            max={heatMetric === "snap" ? heatSnapMax : 1}
            rows={heatSystems.map((id) => {
              const s = systemOf(bench, id);
              const l = splitLabel(s?.label ?? id);
              return { key: id, label: l.name, sub: l.detail, tone: tone(s), tag: s?.indicative ? "indicative" : undefined };
            })}
            cols={heatItems.map((i) => ({ key: i, label: ITEM_LABEL[i] }))}
            cell={(sys, it) => {
              const r = scoped.find((x) => matches(x, { system: sys, item: it as ItemGroup }));
              if (!r) return null;
              const v = heatMetric === "exact" ? r.exact : r.snapRate;
              return { v, display: pct(v), tip: `${int(r.nClips)} clips, ${int(r.nChildren)} children; ${r.condition}` };
            }}
          />
          <Caption>
            {nLine(scoped.filter((r) => r.item !== "all"))}. {LANG_LABEL[lang]}, {SLICE_LABEL[slice]}, {PROMPTS_LABEL[prompts]}. A dot means the
            system was not run on that item type.
          </Caption>
        </figure>
      )}

      <TableView
        summary="Every number in this cut, as a table"
        head={[
          "System",
          "Clips",
          "Children",
          "Correct / misread",
          "Exact match",
          "CER",
          ...(item.includes("L") || item === "letters" ? ["Letter accuracy"] : []),
          "Snap rate",
          ...(isHindi ? ["Devanagari output"] : []),
          "Hallucination",
          "Latency (median, p90)",
        ]}
        rows={sorted.map((r) => [
          <>
            {systemOf(bench, r.system)?.label ?? r.system}
            {systemOf(bench, r.system)?.indicative ? " (indicative)" : ""}
          </>,
          int(r.nClips),
          int(r.nChildren),
          `${int(r.nCorrect)} / ${int(r.nMisread)}`,
          pct(r.exact) ?? "measuring",
          cer(r.cer) ?? "measuring",
          ...(item.includes("L") || item === "letters" ? [pct(r.letterAcc) ?? "measuring"] : []),
          pct(r.snapRate) ?? "measuring",
          ...(isHindi ? [pct(r.scriptDevanagari) ?? "measuring"] : []),
          pct(r.hallucinationRate) ?? "measuring",
          r.latencyMs ? `${ms(r.latencyMs.median)}, ${ms(r.latencyMs.p90)}` : "measuring",
        ])}
      />
      <FlowPending data={data} />
      <DatasetLine data={data} />
    </Section>
  );
}

function FlowPending({ data }: { data: WfData }) {
  if (hasFlowSample(data.bench)) return null;
  return (
    <p className="wf-note wf-flow-pending">
      <span className="wf-bar-key" aria-hidden data-tone="flow" data-tag="on" />
      <span>
        Wispr Flow: sample pending. Test clips played through the Mac&apos;s speakers into Flow, logged on the{" "}
        <a href="/wispr-flow/bench">capture page</a>; until then no Flow numbers are shown.
      </span>
    </p>
  );
}

function DatasetLine({ data }: { data: WfData }) {
  const d = data.bench.dataset;
  if (d.children == null && d.clips == null) return null;
  const share = d.misreadShare
    ? Object.entries(d.misreadShare)
        .map(([k, v]) => `${ITEM_LABEL[k as ItemGroup]} ${pct(v)}`)
        .join(", ")
    : null;
  return (
    <p className="wf-note">
      The data: {int(d.children) ?? "measuring"} children in classes 1 to 3, {int(d.clips) ?? "measuring"} clips
      {d.hours != null ? `, ${dec(d.hours)} hours` : ""}
      {d.split ? `; split by child: ${int(d.split.asr)} train the Kid ASR head, ${int(d.split.judge)} train the judges, ${int(d.split.dev)} dev, ${int(d.split.test)} test` : ""}
      .{share ? ` Share misread on the test children: ${share}.` : ""}
    </p>
  );
}
