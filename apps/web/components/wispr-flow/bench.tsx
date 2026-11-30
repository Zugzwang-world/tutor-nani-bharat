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
  SLICE_LABEL,
  cap,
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
  const inLang = rows.filter((r) => r.lang === lang);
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
  const cut = scoped.filter((r) => r.item === item);

  // systems in the file's order; a system with no row in this cut is left out
  const order = useMemo(() => new Map(bench.systems.map((s, i) => [s.id, i])), [bench.systems]);
  const sorted = [...cut].sort((a, b) => (order.get(a.system) ?? 99) - (order.get(b.system) ?? 99));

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
      return {
        key: r.system,
        label: s?.label ?? r.system,
        sub: s?.runtime,
        value: metric(r),
        display: pct(metric(r)),
        tone: tone(s),
        tag: s?.indicative ? "indicative" : undefined,
        tip: tipFor(r),
      };
    });

  const conds = uniq(cut.map((r) => r.condition)).filter(Boolean);
  const hasFlow = cut.some((r) => systemOf(bench, r.system)?.indicative);
  const flowRow = cut.find((r) => systemOf(bench, r.system)?.indicative);
  const captionTail = (
    <>
      {nLine(cut)}. {LANG_LABEL[lang]} {ITEM_LABEL[item]}, {SLICE_LABEL[slice]}, {PROMPTS_LABEL[prompts]}.
      {conds.length ? ` ${conds.map(cap).join(". ")}.` : ""}
      {hasFlow && flowRow ? ` Wispr Flow is indicative: n = ${int(flowRow.nClips)}, played through speakers.` : ""}
    </>
  );

  // the heat table: systems by item type in this language, slice and prompts
  const heatItems = itemsHave.filter((i) => i !== "all");
  const heatSystems = uniq(scoped.map((r) => r.system)).sort((a, b) => (order.get(a) ?? 99) - (order.get(b) ?? 99));
  const [heatMetric, setHeatMetric] = useState<"exact" | "snap">("exact");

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
        <Seg label="Children" value={slice} options={slices.map((s) => ({ v: s, label: s === "class1-3" ? "classes 1 to 3" : "all held-out" }))} onChange={setSlice} />
        <Seg label="Prompts" value={prompts} options={promptsHave.map((p) => ({ v: p, label: p === "all" ? "all" : p }))} onChange={setPrompts} />
        <Seg label="Items" value={item} options={itemsHave.map((i) => ({ v: i, label: ITEM_LABEL[i] }))} onChange={setItem} />
      </div>

      <div className="wf-chart-pair">
        <figure className="wf-chart">
          <figcaption className="wf-chart-title">
            Exact match on correct readings
            <span className="wf-chart-sub">Higher is better: he read it right, and the system wrote it right.</span>
          </figcaption>
          {sorted.length ? <BarList label="Exact match by system" bars={barsOf((r) => r.exact)} /> : <Empty>No system has run on this cut yet.</Empty>}
          <Caption>{captionTail}</Caption>
        </figure>

        <figure className="wf-chart">
          <figcaption className="wf-chart-title">
            Snap rate on misreads
            <span className="wf-chart-sub">Lower is better for a learner: the share of misreads written as the word on the card.</span>
          </figcaption>
          {sorted.length ? <BarList label="Snap rate by system" bars={barsOf((r) => r.snapRate)} /> : <Empty>No system has run on this cut yet.</Empty>}
          <Caption>{captionTail}</Caption>
        </figure>
      </div>

      {heatItems.length > 1 && heatSystems.length > 0 && (
        <figure className="wf-chart">
          <figcaption className="wf-chart-title">
            By item type
            <span className="wf-chart-sub">
              {heatMetric === "exact" ? "Exact match on correct readings; darker is higher." : "Snap rate on misreads; darker hides more mistakes."}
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
            rows={heatSystems.map((id) => {
              const s = systemOf(bench, id);
              return { key: id, label: s?.label ?? id, tone: tone(s), tag: s?.indicative ? "indicative" : undefined };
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
      <span className="wf-bar-key" aria-hidden data-tone="flow" data-tag="on" /> Wispr Flow: sample pending. Test clips
      played through the Mac&apos;s speakers into Flow, logged on the <a href="/wispr-flow/bench">capture page</a>; until
      then no Flow numbers are shown.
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
