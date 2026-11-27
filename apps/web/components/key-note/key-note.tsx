"use client";
// The no-keys note: a small, calm, always-visible pill on every page of an app built without its keys
// ("Running without keys · Voice and brain: key not set · Data: in memory"). A tap opens the details: which key
// each feature needs, and how to add them. Names only, never values: GET /api/local/status (lib/keys.ts).
//
// Built with the public Supabase keys (Vercel, a filled .env), it renders nothing and fetches nothing, so the
// production app is exactly as before. Placement and colours follow each page (key-note.css, data-place).
import { useEffect, useState } from "react";
import { hasSupabasePublic, type KeyStatus } from "@/lib/keys";
import "./key-note.css";

type Place = "chat" | "stage" | "wall" | "toy" | "presenter";

function placeOf(path: string): Place {
  if (path.startsWith("/stage")) return "stage";
  if (path.startsWith("/home-base")) return "wall";
  if (path.startsWith("/toy")) return "toy";
  if (path.startsWith("/presenter")) return "presenter";
  return "chat";
}

/** What the browser knows when the status call fails: it was built without Supabase, so data is in memory. */
const FALLBACK: KeyStatus = {
  all: false,
  voice: { set: false, keys: ["ELEVENLABS_API_KEY"] },
  brain: { set: false, keys: ["the brain key"], provider: "claude" },
  data: { set: false, keys: ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"], mode: "memory" },
};

function summary(st: KeyStatus): string[] {
  const off = [!st.voice.set && "Voice", !st.brain.set && "brain"].filter(Boolean) as string[];
  const parts: string[] = [];
  if (off.length === 2) parts.push("Voice and brain: key not set");
  else if (off.length === 1) parts.push(`${off[0] === "brain" ? "Brain" : "Voice"}: key not set`);
  if (!st.data.set) parts.push("Data: in memory");
  return parts;
}

export function KeyNote() {
  const [shown, setShown] = useState<{ st: KeyStatus; place: Place } | null>(null);
  const [open, setOpen] = useState(false);
  const built = hasSupabasePublic(); // inlined at build: true on Vercel, so nothing below ever runs there

  useEffect(() => {
    if (built) return;
    let alive = true;
    fetch("/api/local/status", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<KeyStatus>) : FALLBACK))
      .catch(() => FALLBACK)
      .then((st) => {
        if (alive) setShown({ st, place: placeOf(window.location.pathname) });
      });
    return () => {
      alive = false;
    };
  }, [built]);

  if (built || !shown || shown.st.all) return null;
  const { st, place } = shown;
  const none = !st.voice.set && !st.brain.set && !st.data.set;
  const rows = [
    { name: "Voice", set: st.voice.set, keys: st.voice.keys, off: "Nani's hearing and voice (ElevenLabs)" },
    { name: "Brain", set: st.brain.set, keys: st.brain.keys, off: `Nani's answers and the agents (${st.brain.provider === "claude" ? "Claude" : "Kimi"})` },
    { name: "Data", set: st.data.set, keys: st.data.keys, off: "in memory, from content/seed.json (resets on restart)" },
  ];

  return (
    <aside className="kn-note" data-place={place} data-open={open || undefined} aria-label="Keys">
      <button type="button" className="kn-pill" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="kn-dot" aria-hidden />
        <span className="kn-title">
          <span className="kn-long">{none ? "Running without keys" : "Some keys not set"}</span>
          <span className="kn-short">{none ? "No keys" : "Keys"}</span>
        </span>
        {summary(st).map((s) => (
          <span key={s} className="kn-part">
            <span className="kn-sep" aria-hidden>
              ·
            </span>
            {s}
          </span>
        ))}
      </button>
      {open && (
        <div className="kn-panel" role="note">
          {rows.map((r) => (
            <p key={r.name} className="kn-row" data-set={r.set || undefined}>
              <span className="kn-row-name">{r.name}</span>
              {r.set ? (
                <span>key set</span>
              ) : (
                <span>
                  {r.off}: <code className="kn-code">{r.keys.join(", ")}</code> not set
                </span>
              )}
            </p>
          ))}
          <p className="kn-hint">
            Every page works without keys. To add them: copy <code className="kn-code">.env.example</code> to{" "}
            <code className="kn-code">.env</code>, fill it in, then <code className="kn-code">docker compose up --build</code>.
          </p>
        </div>
      )}
    </aside>
  );
}
