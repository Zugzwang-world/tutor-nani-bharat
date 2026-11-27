// Server-side Realtime broadcast over REST. Topics: channelName.toy/wall/chat in types.ts.
// Without Supabase keys (lib/keys.ts) it goes to the in-memory bus, which /api/local/events streams to the pages.
import { clean, hasSupabaseServer } from "./keys";
import { publish } from "./local/bus";

export async function broadcast(topic: string, event: string, payload: unknown): Promise<void> {
  if (!hasSupabaseServer()) {
    publish({ kind: "broadcast", topic, event, payload });
    return;
  }
  const url = clean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = clean(process.env.SUPABASE_SECRET_KEY);
  const res = await fetch(`${url}/realtime/v1/api/broadcast`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ topic, event, payload }] }),
  });
  if (!res.ok) throw new Error(`broadcast ${topic}/${event}: ${res.status} ${await res.text()}`);
}

/** Same as broadcast, but never throws (for best-effort UI signals). */
export async function broadcastSafe(topic: string, event: string, payload: unknown): Promise<void> {
  try {
    await broadcast(topic, event, payload);
  } catch (e) {
    console.error((e as Error).message);
  }
}
