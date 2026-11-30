"use client";
// Live: this session's Learner Mode checks, polling GET /api/learner/profile every 3 s (docs/CONTRACTS.md). Quiet
// when there is nothing yet, when the route answers "key not set", or when the route is not deployed: it then
// polls far less often so the console stays clean. Polling pauses while the tab is hidden.
import { useEffect, useState } from "react";
import { CHILD_ID } from "@/lib/config";
import type { LearnerVerdict } from "@/lib/types";
import { Section, Verdict } from "./parts";

interface LiveCheck {
  at?: string;
  target: string;
  verdict: LearnerVerdict;
  heard?: string;
  snap?: boolean;
  engine?: string;
  intended?: string; // what Flow wrote, when the profile carries it
  flowText?: string;
}
interface Profile {
  checks?: LiveCheck[];
  mastered?: string[];
  inProgress?: string[];
  snapsCaught?: number;
  checked?: number;
}

type State = { kind: "quiet" } | { kind: "ok"; p: Profile };

const VERDICTS: LearnerVerdict[] = ["correct", "close", "wrong"];
const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" });

export function Live() {
  const [st, setSt] = useState<State>({ kind: "quiet" });

  useEffect(() => {
    let dead = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ac = new AbortController();
    const next = (ms: number) => {
      if (!dead) timer = setTimeout(tick, ms);
    };
    async function tick() {
      if (document.hidden) return next(3000);
      let wait = 3000;
      try {
        const r = await fetch(`/api/learner/profile?child=${encodeURIComponent(CHILD_ID)}`, { cache: "no-store", signal: ac.signal });
        if (r.ok) {
          const j = (await r.json().catch(() => null)) as Profile | null;
          if (!dead) setSt(j && typeof j === "object" ? { kind: "ok", p: j } : { kind: "quiet" });
        } else {
          wait = r.status === 404 ? 60000 : 15000; // not deployed yet, or "key not set": stay quiet, ask rarely
          if (!dead) setSt({ kind: "quiet" });
        }
      } catch {
        wait = 15000;
        if (!dead) setSt({ kind: "quiet" });
      }
      next(wait);
    }
    void tick();
    return () => {
      dead = true;
      ac.abort();
      if (timer) clearTimeout(timer);
    };
  }, []);

  const checks = st.kind === "ok" ? (st.p.checks ?? []).filter((c) => c && typeof c.target === "string" && VERDICTS.includes(c.verdict)) : [];
  const recent = [...checks].reverse().slice(0, 8);
  const p = st.kind === "ok" ? st.p : null;
  const total = p?.checked ?? checks.length;
  // the stored checks carry no Flow text today (text and verdicts only); the column shows only if the profile has it
  const showWrote = recent.some((c) => typeof (c.intended ?? c.flowText) === "string");

  return (
    <Section
      id="live"
      title="Live from this session"
      lede="The checks from the live demo with Nani, as they happen: the word, the verdict and what he said. They appear only while the stage's audio check is switched on."
    >
      <div className="wf-live" aria-live="polite">
        <div className="wf-live-head">
          <span className="wf-live-dot" data-on={recent.length ? "on" : undefined} aria-hidden />
          {recent.length ? (
            <span>
              {total} check{total === 1 ? "" : "s"} so far
              {p?.mastered?.length ? `, ${p.mastered.length} word${p.mastered.length === 1 ? "" : "s"} said well` : ""}
              {p?.snapsCaught ? `, ${p.snapsCaught} snap${p.snapsCaught === 1 ? "" : "s"} caught` : ""}
            </span>
          ) : (
            <span>Waiting for the first word. When Aarav reads a word on the stage, it shows here within a few seconds.</span>
          )}
        </div>
        {recent.length > 0 && (
          <div className="wf-tv-scroll">
            <table className="wf-table wf-live-table">
              <thead>
                <tr>
                  <th scope="col">Word</th>
                  <th scope="col">Verdict</th>
                  {showWrote ? <th scope="col">Flow wrote</th> : null}
                  <th scope="col">He said</th>
                  <th scope="col">Judge</th>
                  <th scope="col">Time</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((c, i) => {
                  const wrote = c.intended ?? c.flowText ?? null;
                  const t = c.at ? new Date(c.at) : null;
                  return (
                    <tr key={`${c.at ?? i}-${c.target}`}>
                      <th scope="row">{c.target}</th>
                      <td>
                        <Verdict v={c.verdict} />
                        {c.snap ? <span className="wf-ex-flag" data-k="snap">dictation hid it</span> : null}
                      </td>
                      {showWrote ? <td>{wrote ? `“${wrote}”` : "—"}</td> : null}
                      <td>{c.heard ? `“${c.heard}”` : "—"}</td>
                      <td>{c.engine ?? "—"}</td>
                      <td className="wf-num">{t && !Number.isNaN(t.getTime()) ? timeFmt.format(t) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Section>
  );
}
