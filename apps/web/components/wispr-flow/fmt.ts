// Formatting, labels and row lookups for /wispr-flow. Pure functions, server and browser safe. Numbers always use
// the "en" locale so the server's HTML and the browser's render match (an en-IN browser would group differently).
import type { BenchRow, BenchSystem, ItemGroup, Status, WisprBench } from "@/lib/learner/content-types";

const intFmt = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });
const dec1 = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

/** 0.623 → "62%"; with digits 1 → "62.3%". Null stays null (the caller shows "measuring"). */
export function pct(v: number | null | undefined, digits = 0): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  return `${new Intl.NumberFormat("en", { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(v * 100)}%`;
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
  return v >= 1000 ? `${dec1.format(v / 1000)} s` : `${intFmt.format(v)} ms`;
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
  placeholder: "Numbers pending",
  partial: "Some numbers still measuring",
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

/** Whether the Wispr Flow sample is in the bench yet (cut for 30 Nov: the page says "sample pending" until it is). */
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
/** Item groups to offer, without twins: "W" is dropped when "words" exists, "S" when "sentences" does. */
export function dedupeItems(items: ItemGroup[]): ItemGroup[] {
  return items.filter((i) => !((i === "W" && items.includes("words")) || (i === "S" && items.includes("sentences"))));
}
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
