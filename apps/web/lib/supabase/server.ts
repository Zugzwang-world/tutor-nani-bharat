// Server-only Supabase client with the secret key. Never import from client components.
// Without the keys (lib/keys.ts) it is the in-memory client of the no-keys mode (lib/local/), seeded from content/.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { clean, hasSupabaseServer } from "../keys";
import { localAdmin } from "../local/server-client";

let admin: SupabaseClient | null = null;

export function supabaseAdmin(): SupabaseClient {
  if (!hasSupabaseServer()) return localAdmin();
  if (!admin) {
    const url = clean(process.env.NEXT_PUBLIC_SUPABASE_URL);
    const key = clean(process.env.SUPABASE_SECRET_KEY);
    admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return admin;
}
