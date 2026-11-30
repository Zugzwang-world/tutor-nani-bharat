// Restores the demo seed for one child (server-only). Used by /api/reset.
//
// The seed files are written for one day, `asOf` in content/seed.json and content/progress-seed.json: on that day
// the seed's most recent moments were "yesterday". At reset every date in the seed moves by the same number of
// days, so the seed always ends the day before the reset day and never goes stale: ISO dates and times
// ("2026-11-16", "2026-11-15T19:00:00+05:30") and day labels in the text ("16 Nov") alike.
import seed from "../../../content/seed.json";
import progressSeed from "../../../content/progress-seed.json";
import type { ProgressSeed } from "./types";
import { clockParts } from "./clock";
import { supabaseAdmin } from "./supabase/server";

/** The day the seed was written for, when a seed file does not say. */
const DEFAULT_AS_OF = "2026-11-17";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_MS = 86_400_000;

function dayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
}

function dateKeyOf(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from the seed's `asOf` to `today` (India dates, "YYYY-MM-DD"). */
export function seedShiftDays(asOf: string | undefined, today: string): number {
  return dayNumber(today) - dayNumber(asOf || DEFAULT_AS_OF);
}

/** The year a "16 Nov" label belongs to: the seed's own year, or the year before for a month after `asOf`'s. */
function labelYear(month: number, asOf: string): number {
  const [y, m] = asOf.split("-").map(Number);
  return month + 1 > m ? y - 1 : y;
}

/** Moves every date in one string by `days`. */
export function shiftText(s: string, days: number, asOf: string = DEFAULT_AS_OF): string {
  if (!days) return s;
  const iso = s.replace(/\b(\d{4}-\d{2}-\d{2})(?=T|\b)/g, (k) => dateKeyOf(dayNumber(k) + days));
  return iso.replace(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, (all, d: string, mon: string) => {
    const month = MONTHS.indexOf(mon);
    const n = Date.UTC(labelYear(month, asOf), month, Number(d)) / DAY_MS + days;
    const moved = new Date(n * DAY_MS);
    return `${moved.getUTCDate()} ${MONTHS[moved.getUTCMonth()]}`;
  });
}

/** Moves every date in a JSON value (strings anywhere inside objects and arrays) by `days`. */
export function shiftDeep<T>(v: T, days: number, asOf?: string): T {
  if (!days) return v;
  if (typeof v === "string") return shiftText(v, days, asOf) as T;
  if (Array.isArray(v)) return v.map((x) => shiftDeep(x, days, asOf)) as T;
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = shiftDeep(x, days, asOf);
    return out as T;
  }
  return v;
}

type SeedFile = (typeof seed.files)[number];
type SeedChat = (typeof seed.chat)[number];

export interface SeedRows {
  files: (SeedFile & { child_id: string })[];
  chat: (SeedChat & { child_id: string; audio_url: null })[];
  progressDays: { child_id: string; day: string; data: ProgressSeed["days"][number]["data"] }[];
  shiftDays: number;
}

/** The seed rows for one child, with every date moved so the seed ends the day before `now` (India time). */
export function seedRows(child: string, now: Date = new Date()): SeedRows {
  const today = clockParts(now).dateKey;
  const asOf = (seed as { asOf?: string }).asOf || DEFAULT_AS_OF;
  const shift = seedShiftDays(asOf, today);
  const ps = progressSeed as ProgressSeed & { asOf?: string };
  const pAsOf = ps.asOf || DEFAULT_AS_OF;
  const pShift = seedShiftDays(pAsOf, today);
  return {
    files: shiftDeep(seed.files, shift, asOf).map((f) => ({ ...f, child_id: child })),
    chat: shiftDeep(seed.chat, shift, asOf).map((m) => ({ ...m, child_id: child, audio_url: null })),
    progressDays: shiftDeep(ps.days, pShift, pAsOf).map((d) => ({ child_id: child, day: d.day, data: d.data })),
    shiftDays: shift,
  };
}

export async function resetToSeed(child: string): Promise<{ files: number; messages: number; progressDays: number; shiftDays: number }> {
  const sb = supabaseAdmin();
  const rows = seedRows(child);
  for (const t of ["turns", "messages", "agent_files"]) {
    const { error } = await sb.from(t).delete().eq("child_id", child);
    if (error) throw new Error(`reset ${t}: ${error.message}`);
  }
  const { error: fe } = await sb.from("agent_files").insert(rows.files);
  if (fe) throw new Error(`seed files: ${fe.message}`);
  const { error: me } = await sb.from("messages").insert(rows.chat);
  if (me) throw new Error(`seed chat: ${me.message}`);
  const { error: de } = await sb
    .from("demo_state")
    .upsert({ child_id: child, clock_offset_ms: 0, show_timings: false, updated_at: new Date().toISOString() });
  if (de) throw new Error(`seed demo_state: ${de.message}`);
  const progress = await resetProgress(child, rows.progressDays);
  return { files: rows.files.length, messages: rows.chat.length, progressDays: progress, shiftDays: rows.shiftDays };
}

/** Progress report history: drops every progress day for the child (and its Learner Mode profile), then restores the moved sample history. */
async function resetProgress(child: string, days: SeedRows["progressDays"]): Promise<number> {
  const sb = supabaseAdmin();
  const { error } = await sb.from("progress_days").delete().eq("child_id", child);
  if (error) throw new Error(`reset progress_days: ${error.message}`);
  // TN-03: the child's Learner Mode word profile lives in rows keyed "<child>:learner" (docs/CONTRACTS.md, "Learner Mode").
  const { error: le } = await sb.from("progress_days").delete().eq("child_id", `${child}:learner`);
  if (le) throw new Error(`reset learner profile: ${le.message}`);
  if (!days.length) return 0;
  const { error: pe } = await sb.from("progress_days").insert(days);
  if (pe) throw new Error(`seed progress_days: ${pe.message}`);
  return days.length;
}
