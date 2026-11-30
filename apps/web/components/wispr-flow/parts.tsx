// Small presentational pieces shared by the /wispr-flow sections. No hooks: they render on the server and in the
// browser alike.
import type { ReactNode } from "react";
import type { Status } from "@/lib/learner/content-types";
import type { LearnerVerdict } from "@/lib/types";
import { STATUS_NOTE } from "./fmt";

/** A formatted value, or the calm "not run" state for a null. */
export function Val({ v, unit }: { v: string | null; unit?: string }) {
  if (v == null) return <span className="wf-measuring">not run</span>;
  return (
    <>
      {v}
      {unit ? <span className="wf-unit"> {unit}</span> : null}
    </>
  );
}

/** "Not run in this round" (or "Partial run") for a file whose runs did not all finish. */
export function Pending({ status }: { status: Status | undefined }) {
  const note = status ? STATUS_NOTE[status] : null;
  if (!note) return null;
  return (
    <span className="wf-pending" title="A partial run: some systems ran on part of the test set; the notes under each chart say which">
      <span className="wf-pending-dot" aria-hidden />
      {note}
    </span>
  );
}

export function Section({
  id,
  title,
  lede,
  status,
  children,
  tone,
}: {
  id: string;
  title: string;
  lede?: ReactNode;
  status?: Status;
  children: ReactNode;
  tone?: "plain" | "tint";
}) {
  return (
    <section id={id} className="wf-section" data-tone={tone ?? "plain"} aria-labelledby={`${id}-h`}>
      <div className="wf-wrap">
        <header className="wf-sec-head">
          <h2 id={`${id}-h`}>{title}</h2>
          <Pending status={status} />
        </header>
        {lede ? <p className="wf-sec-lede">{lede}</p> : null}
        {children}
      </div>
    </section>
  );
}

export function Stat({
  label,
  value,
  sub,
  tone,
  size,
}: {
  label: ReactNode;
  value: string | null;
  sub?: ReactNode;
  tone?: "ours" | "flow";
  size?: "text"; // a word rather than a number: set smaller
}) {
  return (
    <div className="wf-stat" data-tone={tone} data-size={size}>
      <div className="wf-stat-v">
        <Val v={value} />
      </div>
      <div className="wf-stat-l">{label}</div>
      {sub ? <div className="wf-stat-s">{sub}</div> : null}
    </div>
  );
}

/** The line under every chart: n clips, n children, the condition. */
export function Caption({ children }: { children: ReactNode }) {
  return <p className="wf-caption">{children}</p>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="wf-empty">{children}</div>;
}

/** The accessible twin of a chart: every value, without hovering. */
export function TableView({ head, rows, summary = "Show the numbers as a table" }: { head: string[]; rows: ReactNode[][]; summary?: string }) {
  if (!rows.length) return null;
  return (
    <details className="wf-tv">
      <summary>{summary}</summary>
      <div className="wf-tv-scroll">
        <table className="wf-table">
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

const VERDICT: Record<LearnerVerdict, { icon: string; label: string }> = {
  correct: { icon: "✓", label: "correct" },
  close: { icon: "↻", label: "close: say it again" },
  wrong: { icon: "✕", label: "not yet" },
};
/** The judge's verdict, always icon plus words. "close" is never shown as wrong. */
export function Verdict({ v, score }: { v: LearnerVerdict; score?: string | null }) {
  const d = VERDICT[v];
  return (
    <span className="wf-verdict" data-v={v}>
      <span aria-hidden>{d.icon}</span> {d.label}
      {score ? <span className="wf-verdict-score"> {score}</span> : null}
    </span>
  );
}

export function Held({ held }: { held: boolean | null }) {
  const t = held == null ? "not tested" : held ? "held" : "not held";
  const k = held == null ? "none" : held ? "yes" : "no";
  return (
    <span className="wf-held" data-held={k}>
      <span aria-hidden>{held == null ? "○" : held ? "✓" : "✕"}</span> {t}
    </span>
  );
}
