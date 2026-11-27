// The handlers behind /api/local/* (server-only). Callers: lib/local/browser-client.ts, and the key note
// (status).
//
//   GET  /api/local/status      which keys are set: names only, never values (always on)
//   GET  /api/local/events      server-sent events: the bus (broadcasts and row changes)     no-keys mode only
//   POST /api/local/query       one read on the memory store: { table, op: "select", … }      no-keys mode only
//   POST /api/local/broadcast   a page's channel.send(): { topic, event, payload, from }      no-keys mode only
//
// With Supabase keys set these answer 404 (the pages talk to Supabase directly), so there is never an open path
// to data behind the secret key. Reads only: every write goes through the app's own API routes, as with Supabase.
import { keyStatus, localData } from "../keys";
import { publish, subscribe } from "./bus";
import type { Query } from "./query";
import { runQuery, tableSizes } from "./store";

const PING_MS = 15_000;

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const off = () => json({ error: "local mode off", note: "Supabase keys are set: pages read Supabase directly." }, 404);

export function status(): Response {
  const st = keyStatus();
  return json({ ...st, ...(st.data.mode === "memory" ? { tables: tableSizes() } : {}) });
}

/** The bus as server-sent events, one `data:` line per event, a comment ping every 15 s. */
export function events(signal: AbortSignal): Response {
  if (!localData()) return off();
  const enc = new TextEncoder();
  let stop = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let done = false;
      const write = (s: string) => {
        if (done) return;
        try {
          controller.enqueue(enc.encode(s));
        } catch {
          stop();
        }
      };
      const unsubscribe = subscribe((e) => write(`data: ${JSON.stringify(e)}\n\n`));
      const ping = setInterval(() => write(": ping\n\n"), PING_MS);
      stop = () => {
        if (done) return;
        done = true;
        unsubscribe();
        clearInterval(ping);
        try {
          controller.close();
        } catch {}
      };
      signal.addEventListener("abort", stop, { once: true });
      write("retry: 2000\n: open\n\n"); // first bytes now: the page's EventSource opens at once
    },
    cancel() {
      stop();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform", // no-transform: compression would hold the stream back
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

/** One read on the memory store. */
export async function query(req: Request): Promise<Response> {
  if (!localData()) return off();
  const q = (await req.json().catch(() => null)) as Query | null;
  if (!q || typeof q.table !== "string" || !Array.isArray(q.filters) || !Array.isArray(q.orders)) {
    return json({ error: "query expected" }, 400);
  }
  if (q.op !== "select") return json({ error: "reads only: writes go through the app's API routes" }, 403);
  return json(runQuery(q));
}

/** A page's broadcast on one of its channels, to every other channel on that topic. */
export async function broadcast(req: Request): Promise<Response> {
  if (!localData()) return off();
  const b = (await req.json().catch(() => null)) as { topic?: unknown; event?: unknown; payload?: unknown; from?: unknown } | null;
  if (!b || typeof b.topic !== "string" || typeof b.event !== "string") return json({ error: "topic and event expected" }, 400);
  publish({ kind: "broadcast", topic: b.topic, event: b.event, payload: b.payload ?? {}, from: typeof b.from === "string" ? b.from : undefined });
  return json({ ok: true });
}
