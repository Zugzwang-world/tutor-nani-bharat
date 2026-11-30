"use client";
// /wispr-flow/bench: the capture page for the Wispr Flow sample (TN-02 5.6). A large focused text box that logs
// every insertion (inputType, text, clip id, timestamps) and the time from a "clip started" mark to the paste.
// It sends nothing to Nani, plays no audio, and keeps its state in this browser's localStorage only.
//
// For a script: press Ctrl+Enter (or call window.wfBench.mark()) to start the next clip, play the clip, dictate
// with Flow, wait for the paste. Clip ids come from ?clips=a,b,c, or ?clips=/some.json, or the file
// /wispr-bench-clips.json (the Coordinator places it under apps/web/public/), or are typed into the list.
import { useCallback, useEffect, useRef, useState } from "react";
import "./capture.css";

const STORE = "wf-bench-v1";
const CLIPS_FILE = "/wispr-bench-clips.json";
const TYPE_MERGE_MS = 1500;

interface LogRow {
  i: number;
  clip: string | null;
  inputType: string;
  text: string;
  startedAt: string | null; // the clip's "started" mark, ISO
  at: string; // when the text landed, ISO
  msFromStart: number | null;
}
interface Settings {
  language: string;
  cleanup: string;
  note: string;
}
interface Saved {
  clips: string[];
  source: string;
  idx: number;
  started: Record<string, number>; // clip id → epoch ms of its "started" mark
  log: LogRow[];
  settings: Settings;
}

const EMPTY: Saved = { clips: [], source: "none", idx: 0, started: {}, log: [], settings: { language: "Hinglish", cleanup: "None", note: "" } };

/** Accepts ["c1", …], [{id}|{clip_id}|{clip}], or {clips: […]}. */
function parseClipJson(j: unknown): string[] {
  const arr = Array.isArray(j) ? j : j && typeof j === "object" && Array.isArray((j as { clips?: unknown }).clips) ? (j as { clips: unknown[] }).clips : [];
  return arr
    .map((x) => {
      if (typeof x === "string" || typeof x === "number") return String(x);
      if (x && typeof x === "object") {
        const o = x as Record<string, unknown>;
        const v = o.id ?? o.clip_id ?? o.clip;
        return v == null ? "" : String(v);
      }
      return "";
    })
    .map((s) => s.trim())
    .filter(Boolean);
}
function parseClipText(s: string): string[] {
  return s
    .split(/[\s,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}
/** The inserted text, from the value before and after (works for pastes, whose `data` is null). */
function insertedBetween(before: string, after: string): string {
  let p = 0;
  while (p < before.length && p < after.length && before[p] === after[p]) p++;
  let s = 0;
  while (s < before.length - p && s < after.length - p && before[before.length - 1 - s] === after[after.length - 1 - s]) s++;
  return after.slice(p, after.length - s);
}

declare global {
  interface Window {
    wfBench?: {
      mark: (clip?: string) => string | null;
      setClips: (ids: string[]) => void;
      json: () => string;
      state: () => { clip: string | null; idx: number; clips: number; rows: number };
    };
  }
}

export function CaptureBench() {
  const [st, setSt] = useState<Saved>(EMPTY);
  const [ready, setReady] = useState(false);
  const [listText, setListText] = useState("");
  const [copied, setCopied] = useState<"" | "ok" | "manual">("");
  const [now, setNow] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const stRef = useRef(st);
  stRef.current = st;
  const lastSeen = useRef("");
  const pre = useRef<{ value: string; inputType: string } | null>(null);

  // ---------- load: ?clips=, then saved state, then the clips file ----------
  useEffect(() => {
    let saved: Saved | null = null;
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) saved = { ...EMPTY, ...(JSON.parse(raw) as Partial<Saved>) } as Saved;
    } catch {
      saved = null;
    }
    const q = new URLSearchParams(window.location.search).get("clips");
    const base = saved ?? EMPTY;
    const apply = (clips: string[], source: string) => {
      // the same list as last time keeps its place; a new list starts at its first clip
      const keep = base.clips.join("\n") === clips.join("\n");
      setSt({ ...base, clips, source, idx: keep ? Math.min(base.idx, clips.length) : 0 });
      setListText(clips.join("\n"));
    };
    async function fromFile(url: string, source: string) {
      try {
        const r = await fetch(url, { cache: "no-store" });
        if (!r.ok) return false;
        const ids = parseClipJson(await r.json());
        if (!ids.length) return false;
        apply(ids, source);
        return true;
      } catch {
        return false;
      }
    }
    void (async () => {
      if (q && /\.json($|\?)/.test(q) && (q.startsWith("/") || q.startsWith("http"))) {
        if (!(await fromFile(q, q))) setSt(base);
      } else if (q) {
        apply(parseClipText(q), "?clips=");
      } else if (saved && saved.clips.length) {
        setSt(saved);
        setListText(saved.clips.join("\n"));
      } else if (!(await fromFile(CLIPS_FILE, CLIPS_FILE))) {
        setSt(base);
      }
      setReady(true);
    })();
  }, []);

  // ---------- save ----------
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(st));
    } catch {
      /* private window or storage blocked: the log still lives on the page */
    }
  }, [st, ready]);

  // a clock for "started 2.1 s ago"
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const current = st.clips[st.idx] ?? null;

  const focusBox = useCallback(() => {
    const el = box.current;
    if (el && document.activeElement !== el) el.focus({ preventScroll: true });
  }, []);

  const addRow = useCallback((inputType: string, text: string) => {
    if (!text) return;
    const t = Date.now();
    setSt((s) => {
      const clip = s.clips[s.idx] ?? null;
      const startedMs = clip ? s.started[clip] : undefined;
      const last = s.log[s.log.length - 1];
      if (
        inputType === "insertText" &&
        last &&
        last.inputType === "insertText" &&
        last.clip === clip &&
        t - Date.parse(last.at) < TYPE_MERGE_MS
      ) {
        const merged = { ...last, text: last.text + text, at: new Date(t).toISOString() };
        return { ...s, log: [...s.log.slice(0, -1), merged] };
      }
      const row: LogRow = {
        i: s.log.length + 1,
        clip,
        inputType,
        text,
        startedAt: startedMs ? new Date(startedMs).toISOString() : null,
        at: new Date(t).toISOString(),
        msFromStart: startedMs ? t - startedMs : null,
      };
      return { ...s, log: [...s.log, row] };
    });
  }, []);

  /** "Clip started": starts the current clip, or, if it was already started, moves to the next one and starts it. */
  const mark = useCallback(
    (clip?: string): string | null => {
      const s = stRef.current;
      let idx = s.idx;
      if (clip) {
        const k = s.clips.indexOf(clip);
        if (k >= 0) idx = k;
      } else if (s.clips[idx] && s.started[s.clips[idx]]) {
        idx = Math.min(idx + 1, s.clips.length - 1);
        if (idx === s.idx) idx = s.clips.length; // the list is done
      }
      const id = s.clips[idx] ?? null;
      setSt((cur) => ({ ...cur, idx: Math.min(idx, Math.max(0, cur.clips.length)), started: id ? { ...cur.started, [id]: Date.now() } : cur.started }));
      const el = box.current;
      if (el) {
        el.value = "";
        lastSeen.current = "";
      }
      focusBox();
      return id;
    },
    [focusBox],
  );

  // ---------- capture every insertion ----------
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onBefore = (e: InputEvent) => {
      pre.current = { value: el.value, inputType: e.inputType || "unknown" };
    };
    const onInput = (e: Event) => {
      const ie = e as InputEvent;
      const before = pre.current?.value ?? lastSeen.current;
      const type = pre.current?.inputType ?? ie.inputType ?? "unknown";
      pre.current = null;
      const text = insertedBetween(before, el.value);
      lastSeen.current = el.value;
      if (type.startsWith("insert") || text) addRow(type, text);
    };
    el.addEventListener("beforeinput", onBefore);
    el.addEventListener("input", onInput);
    // a change no input event reported (e.g. a value set by an accessibility API) is still logged
    const poll = setInterval(() => {
      if (el.value !== lastSeen.current) {
        const text = insertedBetween(lastSeen.current, el.value);
        lastSeen.current = el.value;
        addRow("unobserved", text);
      }
    }, 300);
    return () => {
      el.removeEventListener("beforeinput", onBefore);
      el.removeEventListener("input", onInput);
      clearInterval(poll);
    };
  }, [addRow]);

  // ---------- the shortcut, refocusing, and the script hook ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        mark();
      }
    };
    window.addEventListener("keydown", onKey, true);
    const onFocus = () => setTimeout(focusBox, 0);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("focus", onFocus);
    };
  }, [mark, focusBox]);

  const exportJson = useCallback(() => {
    const s = stRef.current;
    return JSON.stringify(
      {
        version: 1,
        page: "/wispr-flow/bench",
        exportedAt: new Date().toISOString(),
        settings: s.settings,
        clipsSource: s.source,
        clips: s.clips,
        started: Object.fromEntries(Object.entries(s.started).map(([k, v]) => [k, new Date(v).toISOString()])),
        log: s.log,
      },
      null,
      2,
    );
  }, []);

  useEffect(() => {
    window.wfBench = {
      mark,
      setClips: (ids) => {
        const clips = ids.map(String).filter(Boolean);
        setSt((s) => ({ ...s, clips, source: "script", idx: 0 }));
        setListText(clips.join("\n"));
      },
      json: exportJson,
      state: () => {
        const s = stRef.current;
        return { clip: s.clips[s.idx] ?? null, idx: s.idx, clips: s.clips.length, rows: s.log.length };
      },
    };
    return () => {
      delete window.wfBench;
    };
  }, [mark, exportJson]);

  async function copyJson() {
    const j = exportJson();
    try {
      await navigator.clipboard.writeText(j);
      setCopied("ok");
    } catch {
      setCopied("manual");
    }
    setTimeout(() => setCopied((c) => (c === "ok" ? "" : c)), 2500);
    focusBox();
  }

  const keep = (e: React.MouseEvent) => e.preventDefault(); // buttons never take focus from the box
  const startedMs = current ? st.started[current] : undefined;
  const done = st.clips.length > 0 && st.idx >= st.clips.length;
  const loggedFor = (id: string) => st.log.filter((r) => r.clip === id).length;

  return (
    <div className="wfb-page">
      <header className="wfb-head">
        <div>
          <h1>Wispr Flow sample: capture</h1>
          <p>
            Press <kbd>Ctrl</kbd> + <kbd>Enter</kbd> to start the next clip, play it, and dictate with Flow into the box. Each paste is
            logged against its clip. This page sends nothing to Nani and plays no audio.
          </p>
        </div>
        <a href="/wispr-flow" className="wfb-back">
          Learner Mode page
        </a>
      </header>

      <section className="wfb-main" aria-label="Capture">
        <div className="wfb-now" aria-live="polite">
          {done ? (
            <strong>All {st.clips.length} clips done. Copy the JSON.</strong>
          ) : current ? (
            <>
              <span>
                Clip <strong className="wfb-clip">{current}</strong> ({st.idx + 1} of {st.clips.length})
              </span>
              <span className="wfb-since">
                {startedMs ? `started ${((now - startedMs) / 1000).toFixed(1)} s ago` : "not started: press Ctrl + Enter"}
              </span>
            </>
          ) : (
            <span>No clip list yet: type or paste the clip ids on the right. You can still capture without one.</span>
          )}
        </div>
        <textarea
          ref={box}
          className="wfb-box"
          autoFocus
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          aria-label="Flow's text lands here"
          placeholder="Flow's text lands here"
          onBlur={(e) => {
            const to = e.relatedTarget as HTMLElement | null;
            if (!to || !to.closest("[data-keep-focus-off]")) setTimeout(focusBox, 0);
          }}
        />
        <div className="wfb-actions">
          <button type="button" className="wfb-btn wfb-primary" onMouseDown={keep} onClick={() => mark()}>
            Clip started (Ctrl + Enter)
          </button>
          <button
            type="button"
            className="wfb-btn"
            onMouseDown={keep}
            onClick={() => {
              setSt((s) => ({ ...s, idx: Math.min(s.idx + 1, s.clips.length) }));
              focusBox();
            }}
          >
            Skip this clip
          </button>
          <button type="button" className="wfb-btn" onMouseDown={keep} onClick={copyJson}>
            {copied === "ok" ? "Copied" : "Copy JSON"}
          </button>
          <button
            type="button"
            className="wfb-btn wfb-quiet"
            onMouseDown={keep}
            onClick={() => {
              if (window.confirm("Clear the log and the started marks? The clip list stays.")) setSt((s) => ({ ...s, log: [], started: {}, idx: 0 }));
              focusBox();
            }}
          >
            Clear the log
          </button>
        </div>
        {copied === "manual" && (
          <div className="wfb-manual" data-keep-focus-off>
            <p>The clipboard is blocked here. Select all in this box and copy it:</p>
            <textarea readOnly value={exportJson()} onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="wfb-btn" onClick={() => setCopied("")}>
              Done
            </button>
          </div>
        )}

        <h2>Log ({st.log.length})</h2>
        <div className="wfb-scroll">
          <table className="wfb-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Clip</th>
                <th>inputType</th>
                <th>Text</th>
                <th>Started</th>
                <th>Landed</th>
                <th>ms from start</th>
              </tr>
            </thead>
            <tbody>
              {st.log.length === 0 ? (
                <tr>
                  <td colSpan={7} className="wfb-empty">
                    Nothing yet. Dictate or paste into the box above.
                  </td>
                </tr>
              ) : (
                [...st.log].reverse().map((r) => (
                  <tr key={r.i}>
                    <td>{r.i}</td>
                    <td>{r.clip ?? "—"}</td>
                    <td>
                      <code>{r.inputType}</code>
                    </td>
                    <td className="wfb-text">{r.text}</td>
                    <td>{r.startedAt ? r.startedAt.slice(11, 23) : "—"}</td>
                    <td>{r.at.slice(11, 23)}</td>
                    <td>{r.msFromStart ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <aside className="wfb-side" data-keep-focus-off>
        <h2>Clips</h2>
        <p className="wfb-src">
          Source: {st.source === "none" ? "none yet" : st.source}. Times are UTC.
        </p>
        <ol className="wfb-list">
          {st.clips.map((id, k) => {
            const n = loggedFor(id);
            return (
              <li key={`${id}-${k}`} data-current={k === st.idx ? "on" : undefined}>
                <button
                  type="button"
                  onMouseDown={keep}
                  onClick={() => {
                    setSt((s) => ({ ...s, idx: k }));
                    focusBox();
                  }}
                >
                  <span>{id}</span>
                  <span className="wfb-n">{st.started[id] ? (n ? `${n} logged` : "started") : ""}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <label className="wfb-field">
          <span>Type or paste clip ids (one per line, or commas)</span>
          <textarea value={listText} onChange={(e) => setListText(e.target.value)} rows={5} />
        </label>
        <div className="wfb-actions">
          <button
            type="button"
            className="wfb-btn"
            onClick={() => {
              const clips = parseClipText(listText);
              setSt((s) => ({ ...s, clips, source: "typed", idx: 0 }));
              focusBox();
            }}
          >
            Use these ids
          </button>
          <button
            type="button"
            className="wfb-btn wfb-quiet"
            onClick={async () => {
              try {
                const r = await fetch(CLIPS_FILE, { cache: "no-store" });
                const ids = r.ok ? parseClipJson(await r.json()) : [];
                if (ids.length) {
                  setSt((s) => ({ ...s, clips: ids, source: CLIPS_FILE, idx: 0 }));
                  setListText(ids.join("\n"));
                }
              } catch {
                /* no file yet */
              }
              focusBox();
            }}
          >
            Reload {CLIPS_FILE}
          </button>
        </div>

        <h2>Flow settings for this run</h2>
        <label className="wfb-field">
          <span>Language</span>
          <input value={st.settings.language} onChange={(e) => setSt((s) => ({ ...s, settings: { ...s.settings, language: e.target.value } }))} />
        </label>
        <label className="wfb-field">
          <span>Cleanup</span>
          <input value={st.settings.cleanup} onChange={(e) => setSt((s) => ({ ...s, settings: { ...s.settings, cleanup: e.target.value } }))} />
        </label>
        <label className="wfb-field">
          <span>Note (volume, microphone, anything else)</span>
          <input value={st.settings.note} onChange={(e) => setSt((s) => ({ ...s, settings: { ...s.settings, note: e.target.value } }))} />
        </label>
        <p className="wfb-src">
          For scripts: <code>window.wfBench.mark()</code>, <code>.setClips([…])</code>, <code>.json()</code>, <code>.state()</code>.
        </p>
      </aside>
    </div>
  );
}
