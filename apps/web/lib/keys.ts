// Which keys are set: the one place that decides. Shared by server and browser code.
//
// A value counts as set only when it is present, not empty once quotes and spaces are trimmed, and not a
// placeholder: a value starting with "your-" (every value in .env.example) or "<" is NOT set. So a judge who copies
// .env.example to .env unedited gets the no-keys mode, never a crash.
//
// Without keys the app still runs: data lives in memory (lib/local/), seeded from content/seed.json, and every
// feature that needs a key answers 503 with the body from keyNotSet() below, which the pages show as "key not set".
//
// Browser code may call hasSupabasePublic() only: NEXT_PUBLIC_* values are inlined at build time, and only for
// literal `process.env.NEXT_PUBLIC_...` expressions. Every other check reads server env at request time.
import { brainSettings, type BrainProvider } from "./config";

/** The error string of every "key not set" answer (also what the pages look for). */
export const KEY_NOT_SET = "key not set";

/** A value with surrounding spaces and quotes trimmed ("" when missing). */
export function clean(v: string | null | undefined): string {
  return (v ?? "").trim().replace(/^["']|["']$/g, "").trim();
}

/** Present, not empty, and not a placeholder ("your-…" or "<…>"). */
export function isSet(v: string | null | undefined): boolean {
  const s = clean(v);
  return s !== "" && !/^your-/i.test(s) && !s.startsWith("<");
}

/** A server key's value, cleaned, or null when it is not set. Server-only names: read at request time. */
export function keyValue(name: string): string | null {
  const v = process.env[name];
  return isSet(v) ? clean(v) : null;
}

/** A server key's value; throws "<NAME> not set" at once (no network call goes out with a placeholder). */
export function requireKey(name: string): string {
  const v = keyValue(name);
  if (!v) throw new Error(`${name} not set`);
  return v;
}

// ---------- Supabase ----------

/** The browser can reach Supabase: both public values were set when the app was built. */
export function hasSupabasePublic(): boolean {
  return isSet(process.env.NEXT_PUBLIC_SUPABASE_URL) && isSet(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}

/** The server can reach Supabase with the secret key. Without it, data lives in memory. */
export function hasSupabaseServer(): boolean {
  return isSet(process.env.NEXT_PUBLIC_SUPABASE_URL) && isSet(process.env.SUPABASE_SECRET_KEY);
}

/** Data in memory (no Supabase on the server): the local store, bus and /api/local/* routes are live. */
export function localData(): boolean {
  return !hasSupabaseServer();
}

function supabaseMissing(): string[] {
  const out: string[] = [];
  if (!isSet(process.env.NEXT_PUBLIC_SUPABASE_URL)) out.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!isSet(process.env.SUPABASE_SECRET_KEY)) out.push("SUPABASE_SECRET_KEY");
  return out;
}

// ---------- ElevenLabs (Nani's hearing and voice) ----------

export const ELEVEN_KEY = "ELEVENLABS_API_KEY";

export function hasEleven(): boolean {
  return isSet(process.env.ELEVENLABS_API_KEY);
}

// ---------- Brain ----------

/** The live provider: BRAIN_PROVIDER (claude or anthropic means Claude, kimi means Kimi), else content/demo.config.json. */
export function brainProvider(): BrainProvider {
  const env = clean(process.env.BRAIN_PROVIDER).toLowerCase();
  if (env === "claude" || env === "anthropic") return "anthropic";
  if (env === "kimi") return "kimi";
  return brainSettings().provider;
}

/**
 * The brain can answer: the live provider's key is set, or (with Claude primary) the Kimi backup's key, since every
 * Claude call falls back to Kimi.
 */
export function hasBrain(): boolean {
  const p = brainProvider();
  if (keyValue(brainSettings(p).keyEnv)) return true;
  return p === "anthropic" && !!keyValue(brainSettings("kimi").keyEnv);
}

/** The key the live provider needs (what the note names when the brain is off). */
export function brainKeyName(): string {
  return brainSettings(brainProvider()).keyEnv;
}

// ---------- Status and the 503 answer ----------

export type Feature = "voice" | "brain" | "data";

export interface FeatureStatus {
  set: boolean;
  keys: string[]; // the names that are missing (empty when set); never values
}

export interface KeyStatus {
  all: boolean; // every feature has its keys
  voice: FeatureStatus;
  brain: FeatureStatus & { provider: "claude" | "kimi" };
  data: FeatureStatus & { mode: "supabase" | "memory" };
}

/** Names only, never values. Server-side. */
export function keyStatus(): KeyStatus {
  const voice = hasEleven();
  const brain = hasBrain();
  const data = hasSupabaseServer();
  return {
    all: voice && brain && data,
    voice: { set: voice, keys: voice ? [] : [ELEVEN_KEY] },
    brain: { set: brain, keys: brain ? [] : [brainKeyName()], provider: brainProvider() === "anthropic" ? "claude" : "kimi" },
    data: { set: data, keys: data ? [] : supabaseMissing(), mode: data ? "supabase" : "memory" },
  };
}

/** The keys missing for these features (empty: all set). Server-side. */
export function missingFor(features: Feature[]): string[] {
  const st = keyStatus();
  return [...new Set(features.flatMap((f) => st[f].keys))];
}

export interface KeyNotSetBody {
  error: typeof KEY_NOT_SET;
  keys: string[];
  note: string;
}

/** "A, B and C". */
export function listNames(keys: string[]): string {
  return keys.length < 2 ? (keys[0] ?? "") : `${keys.slice(0, -1).join(", ")} and ${keys.at(-1)}`;
}

/** The standard 503 answer of a feature whose key is not set. `note` is shown to the user as is. */
export function keyNotSet(keys: string[], note?: string): Response {
  const body: KeyNotSetBody = { error: KEY_NOT_SET, keys, note: note ?? `Key not set: ${listNames(keys)}.` };
  return Response.json(body, { status: 503, headers: { "Cache-Control": "no-store" } });
}

/**
 * The 503 answer when any key for `features` is missing, else null (go ahead). `what` finishes the note:
 * needKeys(["brain"], "the agents need {keys} to answer") -> "Key not set: the agents need KIMI_API_KEY to answer."
 */
export function needKeys(features: Feature[], what: string): Response | null {
  const keys = missingFor(features);
  if (!keys.length) return null;
  return keyNotSet(keys, `Key not set: ${what.replace("{keys}", listNames(keys))}.`);
}

/** A response body is the "key not set" answer (browser side). */
export function isKeyNotSet(body: unknown): body is KeyNotSetBody {
  return !!body && typeof body === "object" && (body as { error?: unknown }).error === KEY_NOT_SET;
}

/** Reads a failed response: the key-not-set body if it is one, else null. Never throws. */
export async function readKeyNotSet(res: Response): Promise<KeyNotSetBody | null> {
  if (res.status !== 503) return null;
  const body = await res.json().catch(() => null);
  return isKeyNotSet(body) ? body : null;
}
