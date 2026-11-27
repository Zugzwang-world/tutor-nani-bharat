// The query builder of the no-keys mode: the subset of supabase-js that the app uses, as plain data.
//
// `from(table).select(…).eq(…).order(…).limit(…).maybeSingle()` builds a Query; awaiting it (or calling .then)
// hands the Query to an executor: the memory store on the server (lib/local/store.ts), or POST /api/local/query
// in the browser (lib/local/browser-client.ts). Results look like supabase-js results: { data, error, count },
// and a database error is returned, never thrown. Shared by server and browser: no imports.

export type Op = "select" | "insert" | "update" | "upsert" | "delete";
export type FilterOp = "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "in" | "is" | "contains";

export interface Filter {
  col: string; // a column, or a JSON path: "meta->>kind" (text), "meta->kind" (JSON)
  op: FilterOp;
  value: unknown;
  not?: boolean; // .not(col, op, value)
}

export interface Order {
  col: string;
  ascending: boolean;
  nullsFirst?: boolean;
}

export type Row = Record<string, unknown>;

export interface Query {
  table: string;
  op: Op;
  /** select: the column list. Writes: the returning list from a chained .select(), or null (no rows back). */
  columns: string | null;
  values?: Row | Row[];
  onConflict?: string;
  filters: Filter[];
  orders: Order[];
  limit?: number;
  single?: "single" | "maybe";
  count?: "exact" | "planned" | "estimated";
  head?: boolean;
}

export interface QueryError {
  message: string;
  code: string;
  details: string | null;
  hint: string | null;
}

export interface QueryResult {
  data: unknown;
  error: QueryError | null;
  count: number | null;
  status: number;
  statusText: string;
}

export type Executor = (q: Query) => Promise<QueryResult>;

export function queryError(message: string, code = "LOCAL", status = 400): QueryResult {
  return { data: null, error: { message, code, details: null, hint: null }, count: null, status, statusText: "Error" };
}

type CountOpts = { count?: Query["count"]; head?: boolean };

/** One query being built. Thenable like supabase-js builders: each await runs it once. */
export class QueryBuilder implements PromiseLike<QueryResult> {
  constructor(
    private readonly q: Query,
    private readonly exec: Executor,
  ) {}

  /** On a select: the columns (and count/head). After a write: return the written rows. */
  select(columns = "*", opts: CountOpts = {}): this {
    this.q.columns = columns;
    if (opts.count) this.q.count = opts.count;
    if (opts.head) this.q.head = true;
    return this;
  }

  eq(col: string, value: unknown): this {
    return this.filter(col, "eq", value);
  }
  neq(col: string, value: unknown): this {
    return this.filter(col, "neq", value);
  }
  gt(col: string, value: unknown): this {
    return this.filter(col, "gt", value);
  }
  gte(col: string, value: unknown): this {
    return this.filter(col, "gte", value);
  }
  lt(col: string, value: unknown): this {
    return this.filter(col, "lt", value);
  }
  lte(col: string, value: unknown): this {
    return this.filter(col, "lte", value);
  }
  in(col: string, values: readonly unknown[]): this {
    return this.filter(col, "in", [...values]);
  }
  is(col: string, value: null | boolean): this {
    return this.filter(col, "is", value);
  }
  contains(col: string, value: unknown): this {
    return this.filter(col, "contains", value);
  }
  /** .not("nani_text", "is", null) */
  not(col: string, op: FilterOp, value: unknown): this {
    this.q.filters.push({ col, op, value, not: true });
    return this;
  }

  order(col: string, opts: { ascending?: boolean; nullsFirst?: boolean } = {}): this {
    this.q.orders.push({ col, ascending: opts.ascending !== false, nullsFirst: opts.nullsFirst });
    return this;
  }

  limit(n: number): this {
    this.q.limit = n;
    return this;
  }

  /** Exactly one row, else an error. */
  single(): this {
    this.q.single = "single";
    return this;
  }

  /** Zero rows give data null; more than one is an error. */
  maybeSingle(): this {
    this.q.single = "maybe";
    return this;
  }

  then<A = QueryResult, B = never>(
    onFulfilled?: ((r: QueryResult) => A | PromiseLike<A>) | null,
    onRejected?: ((e: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return this.exec(structuredClone(this.q)).then(onFulfilled, onRejected);
  }

  private filter(col: string, op: FilterOp, value: unknown): this {
    this.q.filters.push({ col, op, value });
    return this;
  }
}

/** `client.from(table)`: the five verbs, each starting one QueryBuilder. */
export function tableApi(table: string, exec: Executor) {
  const start = (op: Op, columns: string | null, extra: Partial<Query> = {}) =>
    new QueryBuilder({ table, op, columns, filters: [], orders: [], ...extra }, exec);
  return {
    select: (columns = "*", opts: CountOpts = {}) => start("select", columns, { count: opts.count, head: opts.head }),
    insert: (values: Row | Row[]) => start("insert", null, { values }),
    upsert: (values: Row | Row[], opts: { onConflict?: string } = {}) => start("upsert", null, { values, onConflict: opts.onConflict }),
    update: (values: Row) => start("update", null, { values }),
    delete: () => start("delete", null),
  };
}

// ---------- reading rows (used by the store; pure) ----------

/** The value at a column or JSON path: "meta->>kind" is text (like Postgres ->>), "meta->kind" is the JSON value. */
export function valueAt(row: Row, path: string): unknown {
  const parts = path.split(/->>?/).map((s) => s.trim());
  const text = /->>[^>]*$/.test(path);
  let v: unknown = row[parts[0]];
  for (const k of parts.slice(1)) {
    if (v == null || typeof v !== "object") return null;
    v = (v as Row)[k];
  }
  if (v === undefined) return null;
  if (text && v !== null && typeof v === "object") return JSON.stringify(v);
  if (text && v !== null) return String(v);
  return v;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?(Z|[+-]\d{2}(:?\d{2})?)?$/;

/** Postgres-like ordering: timestamps by time, numbers by value, the rest as text. */
export function compare(a: unknown, b: unknown): number {
  if (typeof a === "string" && typeof b === "string" && ISO_DATE.test(a) && ISO_DATE.test(b)) {
    const x = Date.parse(a);
    const y = Date.parse(b);
    if (!Number.isNaN(x) && !Number.isNaN(y)) return x - y;
  }
  const na = typeof a === "number" ? a : typeof a === "string" && a.trim() !== "" ? Number(a) : NaN;
  const nb = typeof b === "number" ? b : typeof b === "string" && b.trim() !== "" ? Number(b) : NaN;
  if (!Number.isNaN(na) && !Number.isNaN(nb) && (typeof a === "number" || typeof b === "number")) return na - nb;
  const sa = typeof a === "string" ? a : JSON.stringify(a);
  const sb = typeof b === "string" ? b : JSON.stringify(b);
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a == null || b == null) return false;
  if (typeof a === "object" || typeof b === "object") return JSON.stringify(a) === JSON.stringify(b);
  return String(a) === String(b);
}

/** jsonb @>: every part of `b` is in `a`. */
export function containsDeep(a: unknown, b: unknown): boolean {
  if (Array.isArray(b)) return Array.isArray(a) && b.every((x) => a.some((y) => containsDeep(y, x)));
  if (b && typeof b === "object") {
    if (!a || typeof a !== "object" || Array.isArray(a)) return false;
    return Object.entries(b as Row).every(([k, v]) => containsDeep((a as Row)[k], v));
  }
  return same(a, b);
}

/** One filter, with SQL's NULL rules: a comparison with NULL is never true (only `is` matches it). */
export function matches(row: Row, f: Filter): boolean {
  const v = valueAt(row, f.col);
  let r: boolean;
  switch (f.op) {
    case "is":
      r = f.value === null ? v == null : v === f.value;
      break;
    case "eq":
      r = v != null && same(v, f.value);
      break;
    case "neq":
      r = v != null && !same(v, f.value);
      break;
    case "gt":
      r = v != null && compare(v, f.value) > 0;
      break;
    case "gte":
      r = v != null && compare(v, f.value) >= 0;
      break;
    case "lt":
      r = v != null && compare(v, f.value) < 0;
      break;
    case "lte":
      r = v != null && compare(v, f.value) <= 0;
      break;
    case "in":
      r = v != null && Array.isArray(f.value) && f.value.some((x) => same(v, x));
      break;
    case "contains":
      r = v != null && containsDeep(v, f.value);
      break;
    default:
      r = false;
  }
  if (!f.not) return r;
  // NOT of a NULL comparison stays NULL (false), except `is`
  return f.op === "is" ? !r : v != null && !r;
}

/** Sorts in place by the orders, Postgres style: NULLs last when ascending, first when descending. */
export function sortRows(rows: Row[], orders: Order[]): Row[] {
  if (!orders.length) return rows;
  return rows.sort((x, y) => {
    for (const o of orders) {
      const a = valueAt(x, o.col);
      const b = valueAt(y, o.col);
      const nullsFirst = o.nullsFirst ?? !o.ascending;
      if (a == null || b == null) {
        if (a == null && b == null) continue;
        return (a == null) === nullsFirst ? -1 : 1;
      }
      const c = compare(a, b);
      if (c) return o.ascending ? c : -c;
    }
    return 0;
  });
}

/** Keeps the listed columns ("*" keeps all). "name, version" and "name,version" both work. */
export function project(row: Row, columns: string | null): Row {
  if (!columns || columns.trim() === "*") return { ...row };
  const out: Row = {};
  for (const c of columns.split(",").map((s) => s.trim()).filter(Boolean)) out[c] = row[c] ?? null;
  return out;
}
