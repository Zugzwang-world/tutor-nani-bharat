// Formatting, labels and row lookups for /wispr-flow. Pure functions, server and browser safe. Numbers always use
// the "en" locale so the server's HTML and the browser's render match (an en-IN browser would group differently).
import type { BenchRow, BenchSystem, ItemGroup, Status, WisprBench } from "@/lib/learner/content-types";

const intFmt = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });
const dec1 = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

/** 0.623 → "62%"; with digits 1 → "62.3%". Small shares keep one decimal (0.0208 → "2.1%"), so a 2% snap rate
 *  never reads as a round number. Null stays null (the caller shows "not run"). */
export function pct(v: number | null | undefined, digits = 0): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  const d = v !== 0 && Math.abs(v) < 0.1 ? Math.max(digits, 1) : digits;
  return `${new Intl.NumberFormat("en", { maximumFractionDigits: d, minimumFractionDigits: 0 }).format(v * 100)}%`;
}
/** Strips run-internal references from sentences the JSON carries (brief ids, lane names, file paths). */
export function publicText(s: string): string {
  return s
    .replace(/\s*\([^()]*\bTN-\d+[A-Z]?\b[^()]*\)/g, "")
    .replace(/\bTN-\d+[A-Z]?(?:\s+C\d+)?\b/g, "today's plan")
    .replace(/\bL\d+'s\s+/g, "the ")
    .replace(/content\/[\w./-]+/g, "the shared test cases")
    .replace(/~\/[\w./-]+/g, "the stage Mac");
}
/** How a score sits beside a reference: within 2 points is "on par with", never "beats". */
export function parity(diff: number): string {
  return Math.abs(diff) <= 0.02 ? "on par with" : diff > 0 ? "above" : "below";
}
/** A clean top for a share axis: 0.1, 0.2, 0.25, 0.5 or 1. */
export function shareMax(values: (number | null | undefined)[]): number {
  const m = Math.max(0, ...values.filter((v): v is number => v != null && Number.isFinite(v)));
  return [0.1, 0.2, 0.25, 0.5, 1].find((t) => m <= t) ?? 1;
}
/** Percentage points between two shares: 0.04 → "4 points". */
export function points(v: number | null | undefined): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  const p = Math.round(v * 100);
  return `${p} point${Math.abs(p) === 1 ? "" : "s"}`;
}
export function int(v: number | null | undefined): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  return intFmt.format(v);
}
export function dec(v: number | null | undefined): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  return dec1.format(v);
}
export function ms(v: number | null | undefined): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  if (v >= 1000) return `${dec1.format(v / 1000)} s`;
  if (v < 1) return v < 0.05 ? "under 0.1 ms" : `${dec1.format(v)} ms`;
  return `${intFmt.format(v)} ms`;
}
export function cer(v: number | null | undefined): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  return new Intl.NumberFormat("en", { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(v);
}

export const ITEM_LABEL: Record<ItemGroup, string> = {
  CL: "capital letters",
  SL: "small letters",
  W: "words",
  S: "sentences",
  L: "Hindi letters",
  WD: "Hindi words",
  letters: "letters",
  words: "words",
  sentences: "sentences",
  all: "all items",
};
/** The order item groups are shown in, broadest first within each language. */
export const ITEM_ORDER: ItemGroup[] = ["all", "letters", "CL", "SL", "words", "W", "sentences", "S", "L", "WD"];

export const SLICE_LABEL: Record<BenchRow["slice"], string> = {
  "class1-3": "children in classes 1 to 3",
  all: "all held-out children",
};
export const PROMPTS_LABEL: Record<BenchRow["prompts"], string> = {
  seen: "new children, seen prompts",
  unseen: "new children, unseen prompts",
  all: "new children, all prompts",
};
export const LANG_LABEL: Record<BenchRow["lang"], string> = { en: "English", hi: "Hindi" };

export const STATUS_NOTE: Record<Status, string | null> = {
  placeholder: "Not run in this round",
  partial: "Partial run: some systems on part of the test set",
  measured: null,
};

export function systemOf(bench: WisprBench, id: string | null | undefined): BenchSystem | undefined {
  if (!id) return undefined;
  return bench.systems.find((s) => s.id === id);
}
export function systemLabel(bench: WisprBench, id: string | null | undefined): string {
  if (!id) return "";
  return systemOf(bench, id)?.label ?? id;
}
/** The mark colour a system gets: ours in the accent, Wispr Flow (the customer) in blue, the rest grey. */
export function tone(sys: BenchSystem | undefined): "ours" | "flow" | "other" {
  if (!sys) return "other";
  if (sys.kind === "ours") return "ours";
  if (sys.kind === "dictation" || sys.id === "wispr-flow") return "flow";
  return "other";
}

/** Whether the Wispr Flow sample is in the bench yet (not run in this round: the page says so). */
export function hasFlowSample(bench: WisprBench): boolean {
  return bench.systems.some((s) => s.id === "wispr-flow" || s.kind === "dictation");
}

export interface RowKey {
  lang?: BenchRow["lang"];
  item?: ItemGroup;
  slice?: BenchRow["slice"];
  prompts?: BenchRow["prompts"];
  system?: string;
}
export function matches(r: BenchRow, k: RowKey): boolean {
  return (
    (k.lang == null || r.lang === k.lang) &&
    (k.item == null || r.item === k.item) &&
    (k.slice == null || r.slice === k.slice) &&
    (k.prompts == null || r.prompts === k.prompts) &&
    (k.system == null || r.system === k.system)
  );
}
/** Item groups to offer, without twins: "W" is dropped when "words" exists, "S" when "sentences" does; in Hindi the
 *  groups "letters" and "words" are the same clips as "L" and "WD", so the groups go. */
export function dedupeItems(items: ItemGroup[]): ItemGroup[] {
  return items.filter(
    (i) =>
      !(
        (i === "W" && items.includes("words")) ||
        (i === "S" && items.includes("sentences")) ||
        (i === "letters" && items.includes("L")) ||
        (i === "words" && items.includes("WD"))
      ),
  );
}

/** "OpenAI Whisper small (transformers, greedy, no prompt)" → name "OpenAI Whisper small", detail "transformers, …". */
export function splitLabel(label: string): { name: string; detail: string | null } {
  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(label);
  return m && m[1] ? { name: m[1], detail: m[2] } : { name: label, detail: null };
}
export function shortName(bench: WisprBench, id: string | null | undefined): string {
  if (!id) return "";
  return splitLabel(systemLabel(bench, id)).name;
}
/** Replaces system ids in a sentence from the JSON ("whisper-small-hf transcripts …") with their names. */
export function nameIds(bench: WisprBench, text: string): string {
  let out = text;
  for (const s of [...bench.systems].sort((a, b) => b.id.length - a.id.length)) out = out.split(s.id).join(splitLabel(s.label).name);
  return out;
}
/** The condition under a chart: each distinct base condition once, then any per-system progress notes
 *  ("…; run in progress or partial: 52 of 1,500 clips" → "OpenAI Whisper base, 52 of 1,500 clips"). */
export function condLine(bench: WisprBench, rows: BenchRow[]): string {
  const bases = uniq(rows.map((r) => r.condition.split(";")[0].trim().replace(/\.$/, ""))).filter(Boolean);
  const notes = uniq(
    rows
      .filter((r) => r.condition.includes(";"))
      .map((r) => {
        const rest = r.condition.slice(r.condition.indexOf(";") + 1).trim().replace(/\.$/, "");
        const x = rest.replace(/^run in progress or partial:\s*/i, "");
        const label = splitLabel(systemLabel(bench, r.system));
        const who = label.detail && label.name.startsWith("ElevenLabs") ? `${label.name} (${label.detail})` : label.name;
        return x !== rest ? `${who}, ${x}` : `${who}: ${rest}`;
      }),
  );
  return `${bases.map(cap).join(". ")}.${notes.length ? ` Ran on part of the set: ${notes.join("; ")}.` : ""}`;
}

/** Which clip set a row was measured on. Rows are told apart by how their condition starts, never by equality
 *  (the condition carries progress notes such as "run in progress or partial: 572 of 1,500 clips"). */
export type ClipSet = "test" | "subset" | "flow" | "other";
export function setOf(r: BenchRow): ClipSet {
  const c = r.condition.trim().toLowerCase();
  if (c.startsWith("test children")) return "test";
  if (c.startsWith("scribe subset")) return "subset";
  if (c.startsWith("wispr flow sample")) return "flow";
  return "other";
}
export const SET_LABEL: Record<ClipSet, string> = {
  test: "all test children",
  subset: "Scribe subset (balanced)",
  flow: "Wispr Flow sample",
  other: "other clips",
};
export const SET_ORDER: ClipSet[] = ["subset", "test", "other"];
/** "test children (held out)" → "Test children (held out)". */
export function cap(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}
export function uniq<T>(xs: T[]): T[] {
  return [...new Set(xs)];
}

/** "412 clips, 83 children", or a range when the systems differ. Used under every chart. */
export function nLine(rows: { nClips: number; nChildren: number }[]): string {
  if (!rows.length) return "no clips yet";
  const c = rows.map((r) => r.nClips);
  const k = rows.map((r) => r.nChildren);
  const span = (xs: number[], unit: string) => {
    const lo = Math.min(...xs);
    const hi = Math.max(...xs);
    return lo === hi ? `${int(lo)} ${unit}` : `${int(lo)} to ${int(hi)} ${unit}`;
  };
  const same = Math.min(...c) === Math.max(...c) && Math.min(...k) === Math.max(...k);
  return `${span(c, "clips")}, ${span(k, "children")}${same ? "" : " per system"}`;
}
