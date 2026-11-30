// The word profile's storage (server only): progress_days rows with child_id "<child>:learner" and the IST day,
// data = {checks: StoredCheck[]} (docs/CONTRACTS.md, "In Nani"). Through supabaseAdmin(), so it works on the shared
// database and in the no-keys in-memory store alike. /api/reset deletes these rows. Never audio.
import { clockParts } from "../clock";
import { supabaseAdmin } from "../supabase/server";
import { buildProfile, type LearnerProfile, type StoredCheck } from "./profile";

const DAY_CAP = 500; // checks kept per day
export const learnerKey = (child: string) => `${child}:learner`;

/** A child id from a request: letters, digits, dash and underscore only, else the default. */
export function childOf(v: unknown, fallback: string): string {
  const s = typeof v === "string" ? v.trim() : "";
  return /^[a-z0-9_-]{1,40}$/i.test(s) ? s : fallback;
}

export async function addChecks(child: string, add: StoredCheck[]): Promise<void> {
  if (!add.length) return;
  const sb = supabaseAdmin();
  const day = clockParts(new Date()).dateKey;
  const { data, error } = await sb.from("progress_days").select("data").eq("child_id", learnerKey(child)).eq("day", day).limit(1);
  if (error) throw new Error(`learner profile read: ${error.message}`);
  const prev = ((data?.[0]?.data as { checks?: StoredCheck[] } | undefined)?.checks ?? []) as StoredCheck[];
  const checks = [...prev, ...add].slice(-DAY_CAP);
  const { error: we } = await sb.from("progress_days").upsert({ child_id: learnerKey(child), day, data: { checks }, updated_at: new Date().toISOString() });
  if (we) throw new Error(`learner profile write: ${we.message}`);
}

export async function loadChecks(child: string): Promise<StoredCheck[]> {
  const { data, error } = await supabaseAdmin().from("progress_days").select("day, data").eq("child_id", learnerKey(child)).order("day", { ascending: true });
  if (error) throw new Error(`learner profile: ${error.message}`);
  return (data ?? []).flatMap((r) => ((r.data as { checks?: StoredCheck[] })?.checks ?? []) as StoredCheck[]);
}

export async function loadProfile(child: string): Promise<LearnerProfile> {
  return buildProfile(child, await loadChecks(child));
}
