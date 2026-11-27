"use client";
// Browser Supabase client with the publishable key: reads and Realtime only. Writes go through API routes.
// Built without the public keys (lib/keys.ts), it is the no-keys client (lib/local/browser-client.ts): reads and
// Realtime from this app's own server, which keeps the data in memory.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { hasSupabasePublic } from "../keys";
import { localBrowser } from "../local/browser-client";

let client: SupabaseClient | null = null;

function make(): SupabaseClient {
  if (!hasSupabasePublic()) return localBrowser();
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** The page's shared client. */
export function supabaseBrowser(): SupabaseClient {
  client ??= make();
  return client;
}

/**
 * A client of its own, with its own socket: for a hook that must not share channel objects with the rest of the
 * page (supabase-js hands back the same channel for the same topic, and a joined channel takes no new listeners).
 */
export function supabaseBrowserOwn(): SupabaseClient {
  return make();
}
