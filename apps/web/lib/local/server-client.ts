// supabaseAdmin() without Supabase keys (server-only): the same surface the API routes use, on the memory store.
//
// from(table) -> the query builder, run by the store. storage.from(bucket): no files without Supabase, so an
// upload answers an error (the routes that store audio answer "key not set" before they get here), list is
// empty (a call's clip count is 0) and a public URL is empty.
import type { SupabaseClient } from "@supabase/supabase-js";
import { tableApi } from "./query";
import { runQuery } from "./store";

const NO_STORAGE = { message: "storage: Supabase keys not set (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY)" };

function bucket() {
  return {
    upload: async () => ({ data: null, error: NO_STORAGE }),
    list: async () => ({ data: [] as { name: string }[], error: null }),
    getPublicUrl: (path: string) => ({ data: { publicUrl: "", path } }),
    remove: async () => ({ data: [], error: null }),
  };
}

let client: SupabaseClient | null = null;

export function localAdmin(): SupabaseClient {
  client ??= {
    from: (table: string) => tableApi(table, async (q) => runQuery(q)),
    storage: { from: () => bucket() },
  } as unknown as SupabaseClient;
  return client;
}
