// The no-keys mode's database: the five tables in memory (server-only), with the rules the app relies on.
//
// It runs the Query objects that lib/local/query.ts builds, with the schema of record's behaviour
// (supabase/migrations): identity ids, column defaults, created_at/updated_at stamped (and kept as ISO UTC), the
// unique (child_id, name, version) on agent_files, the primary keys of demo_state and progress_days (upsert
// merges on them), and turns_job_once: one job turn per (child_id, meta.jobKey, meta.dueAt). A clash is returned
// as Postgres would ("duplicate key value violates unique constraint …"), so the code's retry and duplicate paths
// keep working. Row changes on the four Realtime tables go to the bus as postgres_changes events.
//
// The store seeds itself on first use from seedRows() (lib/seed.ts: content/seed.json and
// content/progress-seed.json, dates moved so the seed ends yesterday). /api/reset runs resetToSeed() through
// this store like any other client. It lives on globalThis, so dev reloads and route bundles share one copy.
import { CHILD_ID } from "../config";
import { seedRows } from "../seed";
import { publish } from "./bus";
import { matches, project, queryError, sortRows, valueAt, type Query, type QueryResult, type Row } from "./query";

interface Unique {
  name: string;
  cols: string[]; // columns or JSON paths
  where?: (r: Row) => boolean; // a partial index
}

interface TableDef {
  identity: boolean; // id bigint generated always as identity
  key: string[]; // the primary key (upsert's default conflict target)
  defaults: () => Row;
  unique: Unique[];
  realtime: boolean; // in the supabase_realtime publication
}

const now = () => new Date().toISOString();

const TABLES: Record<string, TableDef> = {
  agent_files: {
    identity: true,
    key: ["id"],
    defaults: () => ({ changed_by: null, change_note: null, created_at: now() }),
    unique: [{ name: "agent_files_child_id_name_version_key", cols: ["child_id", "name", "version"] }],
    realtime: true,
  },
  messages: {
    identity: true,
    key: ["id"],
    defaults: () => ({ text: "", audio_url: null, meta: {}, created_at: now() }),
    unique: [],
    realtime: true,
  },
  turns: {
    identity: true,
    key: ["id"],
    defaults: () => ({
      session_id: null,
      kind: "talk",
      child_text: null,
      nani_text: null,
      cues: [],
      file_versions: {},
      timings: {},
      meta: {},
      created_at: now(),
    }),
    unique: [{ name: "turns_job_once", cols: ["child_id", "meta->>jobKey", "meta->>dueAt"], where: (r) => r.kind === "job" }],
    realtime: true,
  },
  demo_state: {
    identity: false,
    key: ["child_id"],
    defaults: () => ({ clock_offset_ms: 0, show_timings: false, updated_at: now() }),
    unique: [],
    realtime: true,
  },
  progress_days: {
    identity: false,
    key: ["child_id", "day"],
    defaults: () => ({ data: {}, updated_at: now() }),
    unique: [],
    realtime: false,
  },
};

const TIME_COLS = ["created_at", "updated_at"];

interface State {
  rows: Record<string, Row[]>;
  nextId: Record<string, number>;
  seeded: boolean;
}

const g = globalThis as typeof globalThis & { __naniLocalStore?: State };
const state: State = (g.__naniLocalStore ??= { rows: {}, nextId: {}, seeded: false });

function rowsOf(table: string): Row[] {
  return (state.rows[table] ??= []);
}

/** Timestamps as ISO UTC, like every timestamp the code compares against ("…Z"). */
function stampTimes(r: Row): Row {
  for (const c of TIME_COLS) {
    const v = r[c];
    if (typeof v === "string" && v) {
      const t = Date.parse(v);
      if (!Number.isNaN(t)) r[c] = new Date(t).toISOString();
    }
  }
  return r;
}

function fresh(table: string, def: TableDef, v: Row): Row {
  const r: Row = { ...def.defaults(), ...structuredClone(v) };
  if (def.identity) {
    state.nextId[table] = (state.nextId[table] ?? 0) + 1;
    r.id = state.nextId[table];
  }
  return stampTimes(r);
}

const keyOf = (r: Row, cols: string[]) => cols.map((c) => JSON.stringify(valueAt(r, c))).join("|");

/** The first unique rule that `r` breaks against `others`, or null. NULL never clashes (as in Postgres). */
function clash(table: string, def: TableDef, r: Row, others: Row[]): string | null {
  const rules: Unique[] = [...(def.identity ? [] : [{ name: `${table}_pkey`, cols: def.key }]), ...def.unique];
  for (const u of rules) {
    if (u.where && !u.where(r)) continue;
    if (u.cols.some((c) => valueAt(r, c) == null)) continue;
    const k = keyOf(r, u.cols);
    if (others.some((o) => o !== r && (!u.where || u.where(o)) && keyOf(o, u.cols) === k)) return u.name;
  }
  return null;
}

const duplicate = (name: string) =>
  queryError(`duplicate key value violates unique constraint "${name}"`, "23505", 409);

function emit(table: string, type: "INSERT" | "UPDATE" | "DELETE", next: Row | null, old: Row | null): void {
  if (!TABLES[table]?.realtime) return;
  publish({ kind: "pg", table, type, new: next ? structuredClone(next) : {}, old: old ? structuredClone(old) : {}, at: now() });
}

/** What a query returns: rows projected, then single/maybeSingle, as supabase-js does. */
function answer(q: Query, rows: Row[], count: number | null = null): QueryResult {
  const base = { error: null, count, status: 200, statusText: "OK" };
  if (q.head) return { ...base, data: null };
  if (q.op !== "select" && q.columns === null) return { ...base, data: null, status: q.op === "insert" ? 201 : 204 };
  const out = rows.map((r) => project(structuredClone(r), q.columns));
  if (q.single) {
    if (out.length === 1) return { ...base, data: out[0] };
    if (out.length === 0 && q.single === "maybe") return { ...base, data: null };
    return queryError("JSON object requested, multiple (or no) rows returned", "PGRST116", 406);
  }
  return { ...base, data: out };
}

const asList = (v: Query["values"]): Row[] => (Array.isArray(v) ? v : v ? [v] : []);

/** Runs one query on the memory tables. Never throws: errors come back in `error`. */
export function runQuery(q: Query): QueryResult {
  ensureSeeded();
  const def = TABLES[q.table];
  if (!def) return queryError(`relation "public.${q.table}" does not exist`, "42P01", 404);
  const table = rowsOf(q.table);
  const hit = (r: Row) => q.filters.every((f) => matches(r, f));

  switch (q.op) {
    case "select": {
      const found = sortRows(table.filter(hit), q.orders);
      const count = q.count ? found.length : null;
      return answer(q, q.limit !== undefined ? found.slice(0, q.limit) : found, count);
    }

    case "insert": {
      const added = asList(q.values).map((v) => fresh(q.table, def, v));
      for (const r of added) {
        const name = clash(q.table, def, r, [...table, ...added]);
        if (name) return duplicate(name);
      }
      table.push(...added);
      for (const r of added) emit(q.table, "INSERT", r, null);
      return answer(q, added);
    }

    case "upsert": {
      const target = q.onConflict ? q.onConflict.split(",").map((s) => s.trim()) : def.key;
      const out: Row[] = [];
      for (const v of asList(q.values)) {
        const probe = stampTimes(structuredClone(v));
        const cur = table.find((r) => keyOf(r, target) === keyOf(probe, target));
        if (cur) {
          const old = structuredClone(cur);
          Object.assign(cur, probe); // merge: columns not given keep their values
          emit(q.table, "UPDATE", cur, old);
          out.push(cur);
        } else {
          const r = fresh(q.table, def, v);
          const name = clash(q.table, def, r, table);
          if (name) return duplicate(name);
          table.push(r);
          emit(q.table, "INSERT", r, null);
          out.push(r);
        }
      }
      return answer(q, out);
    }

    case "update": {
      const patch = stampTimes(structuredClone((q.values as Row) ?? {}));
      const changed: Row[] = [];
      for (const r of table.filter(hit)) {
        const old = structuredClone(r);
        Object.assign(r, structuredClone(patch));
        changed.push(r);
        emit(q.table, "UPDATE", r, old);
      }
      return answer(q, changed);
    }

    case "delete": {
      const gone = table.filter(hit);
      state.rows[q.table] = table.filter((r) => !hit(r));
      for (const r of gone) emit(q.table, "DELETE", null, r);
      return answer(q, gone);
    }

    default:
      return queryError(`unsupported operation ${String(q.op)}`);
  }
}

/** The seed for the default child, loaded once (on the first query, never at module load: seed.ts imports us). */
function ensureSeeded(): void {
  if (state.seeded) return;
  state.seeded = true;
  const s = seedRows(CHILD_ID);
  const put = (table: string, list: Row[]) => {
    const def = TABLES[table];
    rowsOf(table).push(...list.map((v) => fresh(table, def, v)));
  };
  put("agent_files", s.files as unknown as Row[]);
  put("messages", s.chat as unknown as Row[]);
  put("demo_state", [{ child_id: CHILD_ID, clock_offset_ms: 0, show_timings: false }]);
  put("progress_days", s.progressDays as unknown as Row[]);
  console.log(
    `[local] no Supabase keys: data in memory, seeded from content/ (${s.files.length} files, ${s.chat.length} messages, ` +
      `${s.progressDays.length} progress days, dates moved ${s.shiftDays} days)`,
  );
}

/** Row counts per table (for the status line). */
export function tableSizes(): Record<string, number> {
  ensureSeeded();
  return Object.fromEntries(Object.keys(TABLES).map((t) => [t, rowsOf(t).length]));
}
