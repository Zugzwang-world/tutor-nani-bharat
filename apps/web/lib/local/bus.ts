// The no-keys mode's Realtime: one in-process event bus (server-only).
//
// Two kinds of events, the same two the pages hear from Supabase Realtime:
//   broadcast: { topic: "wall:aarav", event: "cue", payload } from lib/broadcast.ts or a page's channel.send()
//   pg:        a row change in the memory store, like postgres_changes (INSERT, UPDATE, DELETE with new and old)
// GET /api/local/events streams the bus to each page as server-sent events. Kept on globalThis: Next can load
// this module once per route bundle (and again on a dev reload), and they must all share one bus.

export type BusEvent =
  | { kind: "broadcast"; topic: string; event: string; payload: unknown; from?: string } // from: the sending channel
  | { kind: "pg"; table: string; type: "INSERT" | "UPDATE" | "DELETE"; new: Record<string, unknown>; old: Record<string, unknown>; at: string };

type Listener = (e: BusEvent) => void;

const g = globalThis as typeof globalThis & { __naniLocalBus?: Set<Listener> };
const listeners: Set<Listener> = (g.__naniLocalBus ??= new Set());

export function publish(e: BusEvent): void {
  for (const fn of [...listeners]) {
    try {
      fn(e);
    } catch (err) {
      console.warn(`[local] listener failed: ${(err as Error).message}`);
    }
  }
}

/** Returns the stop function. */
export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function listenerCount(): number {
  return listeners.size;
}
