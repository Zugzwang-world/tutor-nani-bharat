"use client";
// The ?flowlog panel (TN-01, brief 5.1): the founder's voice test on /stage and /toy. It reads the page log
// (window.__nani.log, lib/nani-log.ts) and lists each insertion into Nani's line box: its inputType and text,
// dictation or typing, key to paste, paste to send, send to the first sentence heard, and echo drops.
// "Copy log" puts the raw log on the clipboard, for Claude Code to read back into SELFTEST.md.
import { useEffect, useState, useSyncExternalStore } from "react";
import { naniLogSnapshot, type NaniLogEvent } from "@/lib/nani-log";
import "./hearing.css";

const POLL_MS = 400;
/** A Flow key event this long before a paste still counts for key to paste. */
const KEY_WINDOW_MS = 30_000;

const noSubscribe = () => () => {};

/** `?flowlog` is in the address (read without useSearchParams, which needs a Suspense boundary here). */
export function useFlowLogFlag(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).has("flowlog"),
    () => false,
  );
}

interface Row {
  at: number;
  kind: "dictation" | "typing" | "echo" | "paw";
  inputType: string;
  text: string;
  keyToPaste?: number;
  pasteToSend?: number;
  sendToHeard?: number;
  pasteToHeard?: number;
  turn?: number;
  end?: string; // fallback, notice or bye
  check?: string; // TN-03: the Learner Mode word checks for this turn ("Moon close")
}

/** One row per insertion (and per paw turn), with its timings, from the log. */
export function flowRows(log: NaniLogEvent[]): Row[] {
  const rows: Row[] = [];
  let lastKey = -Infinity;
  let open: Row[] = []; // insertions since the last send
  const byTurn = new Map<number, { send: number; row?: Row }>();
  for (const e of log) {
    switch (e.t) {
      case "flowKey":
        lastKey = e.at;
        break;
      case "insert": {
        // Typing comes a key at a time: one row per typed run.
        const prev = open[open.length - 1];
        if (!e.dictation && prev?.kind === "typing") {
          prev.text += e.text;
          break;
        }
        const r: Row ={ at: e.at, kind: e.dictation ? "dictation" : "typing", inputType: e.inputType, text: e.text };
        if (e.dictation && e.at - lastKey < KEY_WINDOW_MS) r.keyToPaste = e.at - lastKey;
        rows.push(r);
        open.push(r);
        break;
      }
      case "echoDrop": {
        const r = [...open].reverse().find((x) => x.text === e.text);
        if (r) {
          r.kind = "echo";
          open = open.filter((x) => x !== r);
        }
        break;
      }
      case "send": {
        let r = [...open].reverse().find((x) => x.kind === "dictation") ?? open[open.length - 1];
        if (e.source === "paw") {
          r = { at: e.at, kind: "paw", inputType: "paw", text: "(paw recording)" };
          rows.push(r);
        }
        if (r) {
          r.turn = e.turn;
          if (r.kind !== "paw") r.pasteToSend = e.at - r.at;
        }
        byTurn.set(e.turn, { send: e.at, row: r });
        open = [];
        break;
      }
      case "heard": {
        const t = byTurn.get(e.turn);
        if (t?.row?.kind === "paw") t.row.text = `(paw) ${e.text}`;
        break;
      }
      case "play": {
        const t = byTurn.get(e.turn);
        if (!t?.row || t.row.sendToHeard !== undefined) break;
        t.row.sendToHeard = e.at - t.send;
        if (t.row.kind !== "paw") t.row.pasteToHeard = e.at - t.row.at;
        break;
      }
      case "learner": {
        const t = byTurn.get(e.turn);
        if (t?.row) t.row.check = `${t.row.check ? `${t.row.check}, ` : ""}${e.target} ${e.verdict}${e.snap ? " (snap)" : ""}`;
        break;
      }
      case "fallback":
      case "notice":
      case "bye": {
        const t = byTurn.get(e.turn);
        if (t?.row) t.row.end = e.t === "fallback" ? `fallback ${e.id}` : e.t === "notice" ? "key not set" : "bye";
        break;
      }
    }
  }
  return rows;
}

const ms = (n?: number) => (n === undefined ? "·" : `${Math.round(n)}`);

function median(xs: number[]): number | undefined {
  if (!xs.length) return undefined;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function FlowLog() {
  const on = useFlowLogFlag();
  const [log, setLog] = useState<NaniLogEvent[]>([]);
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!on) return;
    let n = -1;
    let lastAt = -1;
    const tick = () => {
      const snap = naniLogSnapshot();
      const at = snap.length ? snap[snap.length - 1].at : -1;
      if (snap.length === n && at === lastAt) return;
      n = snap.length;
      lastAt = at;
      setLog(snap);
    };
    tick();
    const id = setInterval(tick, POLL_MS);
    return () => clearInterval(id);
  }, [on]);

  if (!on) return null;
  const rows = flowRows(log);
  const heard = rows.filter((r) => r.kind === "dictation" && r.pasteToHeard !== undefined).map((r) => r.pasteToHeard!);
  const med = median(heard);
  const echoes = rows.filter((r) => r.kind === "echo").length;

  return (
    <aside className="hear-log" aria-label="Flow log">
      <div className="hear-log-head">
        <b>Flow log</b>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const text = JSON.stringify(naniLogSnapshot(), null, 0);
            void navigator.clipboard?.writeText(text).then(
              () => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              },
              () => console.log("[flowlog]", text),
            );
          }}
        >
          {copied ? "Copied" : "Copy log"}
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen((o) => !o)}>
          {open ? "Hide" : "Show"}
        </button>
      </div>
      {open && (
        <div className="hear-log-body">
          {rows.length === 0 ? (
            <p>Nothing yet. Speak with Flow into Aarav&apos;s line.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>s</th>
                  <th>turn</th>
                  <th>kind</th>
                  <th>inputType</th>
                  <th>text</th>
                  <th>key→paste</th>
                  <th>paste→send</th>
                  <th>send→heard</th>
                  <th>paste→heard</th>
                  <th>end</th>
                  <th>check</th>
                </tr>
              </thead>
              <tbody>
                {rows
                  .slice(-60)
                  .reverse()
                  .map((r, k) => (
                    <tr key={`${r.at}-${k}`} data-kind={r.kind}>
                      <td>{(r.at / 1000).toFixed(1)}</td>
                      <td>{r.turn ?? "·"}</td>
                      <td>{r.kind}</td>
                      <td>{r.inputType}</td>
                      <td className="hear-log-text">{r.text}</td>
                      <td>{ms(r.keyToPaste)}</td>
                      <td>{ms(r.pasteToSend)}</td>
                      <td>{ms(r.sendToHeard)}</td>
                      <td>{ms(r.pasteToHeard)}</td>
                      <td>{r.end ?? ""}</td>
                      <td>{r.check ?? ""}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      <div className="hear-log-sum">
        dictations {rows.filter((r) => r.kind === "dictation").length} · typed {rows.filter((r) => r.kind === "typing").length} · echo drops {echoes} ·
        paste→heard median {ms(med)} ms (n {heard.length})
      </div>
    </aside>
  );
}
