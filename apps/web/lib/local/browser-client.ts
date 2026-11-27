"use client";
// supabaseBrowser() without Supabase keys: the same surface the pages use, served by this app's own server.
//
//   from(table).select(…)…   reads only, run on the server's memory store by POST /api/local/query
//   channel(topic).on(…)     Realtime: broadcast and postgres_changes events, from ONE EventSource per page on
//                            GET /api/local/events (a page opens ~10 channels; one stream each would use up the
//                            browser's six HTTP/1.1 connections and stall every fetch)
//   channel.send / httpSend  POST /api/local/broadcast; like Supabase, a channel never hears its own broadcast
//
// Never imports the store or the seed: they must stay out of the browser bundle.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BusEvent } from "./bus";
import { queryError, tableApi, type Query, type QueryResult } from "./query";

type Status = "SUBSCRIBED" | "CHANNEL_ERROR" | "CLOSED" | "TIMED_OUT";
type Handler =
  | { type: "broadcast"; event: string; cb: (m: { type: "broadcast"; event: string; payload: unknown }) => void }
  | { type: "postgres_changes"; event: string; table: string; filter: [string, string] | null; cb: (p: unknown) => void };

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

async function post(path: string, body: unknown): Promise<Response> {
  return fetch(`/api/local/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

async function runRead(q: Query): Promise<QueryResult> {
  try {
    const res = await post("query", q);
    const j = (await res.json().catch(() => null)) as QueryResult | null;
    return j && "data" in j ? j : queryError(`local query ${res.status}`, "LOCAL", res.status);
  } catch (e) {
    return queryError(`local query failed: ${(e as Error).message}`, "LOCAL", 0);
  }
}

// ---------- the page's one event stream ----------

const hub = {
  es: null as EventSource | null,
  open: false,
  channels: new Set<LocalChannel>(),
  closeTimer: null as ReturnType<typeof setTimeout> | null,

  join(ch: LocalChannel) {
    this.channels.add(ch);
    if (this.closeTimer) clearTimeout(this.closeTimer);
    this.closeTimer = null;
    if (!this.es) this.connect();
    else if (this.open) queueMicrotask(() => ch.status("SUBSCRIBED"));
  },

  leave(ch: LocalChannel) {
    this.channels.delete(ch);
    if (this.channels.size || this.closeTimer) return;
    // React remounts (and a quick close and reopen) reuse the stream; a page with no channels left drops it.
    this.closeTimer = setTimeout(() => {
      this.closeTimer = null;
      if (this.channels.size || !this.es) return;
      this.es.close();
      this.es = null;
      this.open = false;
    }, 5000);
  },

  connect() {
    const es = new EventSource("/api/local/events");
    this.es = es;
    es.onopen = () => {
      this.open = true;
      for (const ch of [...this.channels]) ch.status("SUBSCRIBED"); // also after a reconnect: pages catch up
    };
    es.onerror = () => {
      if (!this.open) return;
      this.open = false;
      for (const ch of [...this.channels]) ch.status("CHANNEL_ERROR"); // EventSource reconnects by itself
    };
    es.onmessage = (m) => {
      let e: BusEvent;
      try {
        e = JSON.parse(m.data) as BusEvent;
      } catch {
        return;
      }
      for (const ch of [...this.channels]) ch.deliver(e);
    };
  },
};

// ---------- channels ----------

class LocalChannel {
  state: "closed" | "joining" | "joined" | "leaving" = "closed";
  readonly id = uid();
  private handlers: Handler[] = [];
  private onStatus: ((s: Status, err?: Error) => void) | null = null;

  constructor(
    readonly topic: string,
    private readonly owner: LocalBrowserClient,
  ) {}

  on(type: string, filter: Record<string, string> | undefined, cb: (p: never) => void): this {
    const f = filter ?? {};
    if (type === "broadcast") this.handlers.push({ type, event: f.event ?? "*", cb: cb as Handler["cb"] } as Handler);
    else if (type === "postgres_changes") {
      const m = (f.filter ?? "").match(/^([\w]+)=eq\.(.+)$/);
      this.handlers.push({ type, event: f.event ?? "*", table: f.table ?? "*", filter: m ? [m[1], m[2]] : null, cb: cb as (p: unknown) => void });
    }
    return this;
  }

  subscribe(cb?: (s: Status, err?: Error) => void): this {
    this.onStatus = cb ?? null;
    if (this.state === "closed") {
      this.state = "joining";
      this.owner.track(this);
      hub.join(this);
    }
    return this;
  }

  status(s: Status): void {
    if (this.state === "closed" || this.state === "leaving") return;
    this.state = s === "SUBSCRIBED" ? "joined" : "joining";
    this.onStatus?.(s);
  }

  async send(m: { type?: string; event: string; payload?: unknown }): Promise<"ok" | "error"> {
    return this.publish(m.event, m.payload);
  }

  async httpSend(event: string, payload: unknown): Promise<{ success: boolean }> {
    return { success: (await this.publish(event, payload)) === "ok" };
  }

  async unsubscribe(): Promise<"ok"> {
    if (this.state !== "closed") {
      this.state = "closed";
      hub.leave(this);
      this.owner.untrack(this);
    }
    return "ok";
  }

  deliver(e: BusEvent): void {
    if (this.state !== "joined") return;
    if (e.kind === "broadcast") {
      if (e.topic !== this.topic || e.from === this.id) return;
      for (const h of this.handlers) {
        if (h.type === "broadcast" && (h.event === "*" || h.event === e.event)) h.cb({ type: "broadcast", event: e.event, payload: e.payload });
      }
      return;
    }
    for (const h of this.handlers) {
      if (h.type !== "postgres_changes") continue;
      if (h.table !== "*" && h.table !== e.table) continue;
      if (h.event !== "*" && h.event !== e.type) continue;
      const row = e.type === "DELETE" ? e.old : e.new;
      if (h.filter && String(row?.[h.filter[0]]) !== h.filter[1]) continue;
      h.cb({ schema: "public", table: e.table, commit_timestamp: e.at, eventType: e.type, new: e.new, old: e.old, errors: null });
    }
  }

  private async publish(event: string, payload: unknown): Promise<"ok" | "error"> {
    try {
      const res = await post("broadcast", { topic: this.topic, event, payload, from: this.id });
      return res.ok ? "ok" : "error";
    } catch {
      return "error";
    }
  }
}

// ---------- the client ----------

class LocalBrowserClient {
  private mine = new Set<LocalChannel>();

  from(table: string) {
    return tableApi(table, runRead);
  }

  /** A new channel object every time (supabase-js would hand back the same one for a topic). */
  channel(topic: string): LocalChannel {
    return new LocalChannel(topic, this);
  }

  async removeChannel(ch: LocalChannel): Promise<"ok"> {
    return ch.unsubscribe();
  }

  async removeAllChannels(): Promise<"ok"[]> {
    return Promise.all([...this.mine].map((ch) => ch.unsubscribe()));
  }

  getChannels(): LocalChannel[] {
    return [...this.mine];
  }

  /** realtime.disconnect() closes this client's channels only; the page's shared stream stays for the others. */
  readonly realtime = {
    disconnect: () => {
      void this.removeAllChannels();
    },
    setAuth: () => {},
  };

  track(ch: LocalChannel) {
    this.mine.add(ch);
  }

  untrack(ch: LocalChannel) {
    this.mine.delete(ch);
  }
}

/** A client of the no-keys mode. Each call makes a new client; all of them share the page's one event stream. */
export function localBrowser(): SupabaseClient {
  return new LocalBrowserClient() as unknown as SupabaseClient;
}
