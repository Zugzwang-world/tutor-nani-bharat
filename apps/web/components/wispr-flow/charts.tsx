"use client";
// The charts on /wispr-flow, in plain HTML and SVG (no chart library). The forms follow the dataviz method:
// ranked horizontal bars in the emphasis form (ours in the accent, Wispr Flow in blue, the rest grey), a bullet
// with the paper's two marks, a line for curves (crosshair on hover), a confusion grid and a heat table in one
// blue ramp. Every chart has a hover or focus readout and a table view beside it.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type Tone = "ours" | "flow" | "other";

export interface Bar {
  key: string;
  label: string;
  sub?: string;
  value: number | null; // 0..max
  display: string | null; // formatted value, null shows "measuring"
  tone: Tone;
  tag?: string; // e.g. "indicative"
  tip?: ReactNode; // extra lines for the readout
}

export interface Marker {
  at: number; // same scale as the bars
  label: string;
}

/** Horizontal bars, one per row, all from one zero baseline; the value sits at each bar's tip. */
export function BarList({ bars, max = 1, markers = [], label }: { bars: Bar[]; max?: number; markers?: Marker[]; label: string }) {
  const frac = (v: number) => Math.max(0, Math.min(1, v / max));
  return (
    <div className="wf-bars" role="list" aria-label={label}>
      {markers.length > 0 && (
        <div className="wf-bar wf-bar-axis" aria-hidden>
          <div className="wf-bar-name" />
          <div className="wf-bar-area" style={{ height: `${markers.length * 18}px` }}>
            {markers.map((m, i) => (
              <span key={m.label} className="wf-mark-label" style={{ ["--x" as string]: frac(m.at), top: `${i * 18}px` }}>
                {m.label}
              </span>
            ))}
          </div>
        </div>
      )}
      {bars.map((b) => (
        <div key={b.key} className="wf-bar" role="listitem" tabIndex={0} data-tone={b.tone}>
          <div className="wf-bar-name">
            <span className="wf-bar-key" aria-hidden data-tone={b.tone} data-tag={b.tag ? "on" : undefined} />
            <span>
              {b.label}
              {b.tag ? <span className="wf-tag">{b.tag}</span> : null}
              {b.sub ? <span className="wf-bar-sub">{b.sub}</span> : null}
            </span>
          </div>
          <div className="wf-bar-area">
            {markers.map((m) => (
              <span key={m.label} className="wf-mark" style={{ ["--x" as string]: frac(m.at) }} aria-hidden />
            ))}
            {b.value != null ? (
              <>
                <span className="wf-bar-fill" data-tone={b.tone} data-tag={b.tag ? "on" : undefined} style={{ ["--x" as string]: frac(b.value) }} />
                <span className="wf-bar-val" style={{ ["--x" as string]: frac(b.value) }}>
                  {b.display}
                </span>
              </>
            ) : (
              <span className="wf-bar-val wf-measuring" style={{ ["--x" as string]: 0 }}>
                measuring
              </span>
            )}
          </div>
          <div className="wf-tip" role="tooltip">
            <strong>{b.display ?? "measuring"}</strong>
            <span>{b.label}</span>
            {b.tip}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The width of a box, measured after mount (the server renders at the fallback width). */
function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((es) => {
      const cw = Math.round(es[0]?.contentRect.width ?? 0);
      if (cw > 0) setW(cw);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, w };
}

export interface Pt {
  x: number;
  y: number;
}

/** One line on one axis: a curve over steps or checks. A crosshair snaps to the nearest point. */
export function LineChart({
  points,
  xLabel,
  yLabel,
  yFormat,
  yMax,
  highlightX,
  highlightLabel,
  tone = "ours",
}: {
  points: Pt[];
  xLabel: string;
  yLabel: string;
  yFormat: (v: number) => string;
  yMax?: number;
  highlightX?: number;
  highlightLabel?: string;
  tone?: Tone;
}) {
  const { ref, w } = useWidth(640);
  const [hover, setHover] = useState<number | null>(null);
  const H = 230;
  const m = { l: 48, r: 18, t: 16, b: 40 };
  const pts = useMemo(() => [...points].sort((a, b) => a.x - b.x), [points]);
  if (!pts.length) return null;
  const x0 = pts[0].x;
  const x1 = pts[pts.length - 1].x === x0 ? x0 + 1 : pts[pts.length - 1].x;
  const top = yMax ?? niceMax(Math.max(...pts.map((p) => p.y)));
  const iw = Math.max(40, w - m.l - m.r);
  const ih = H - m.t - m.b;
  const sx = (x: number) => m.l + ((x - x0) / (x1 - x0)) * iw;
  const sy = (y: number) => m.t + ih - (Math.max(0, Math.min(top, y)) / top) * ih;
  const d = pts.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join("");
  const area = `${d}L${sx(pts[pts.length - 1].x).toFixed(1)},${sy(0)}L${sx(pts[0].x).toFixed(1)},${sy(0)}Z`;
  const yStep = niceStep(top / 4);
  const yTicks = Array.from({ length: Math.floor(top / yStep + 1e-9) + 1 }, (_, i) => Math.round(i * yStep * 1e6) / 1e6);
  const xTicks = tickXs(pts.map((p) => p.x), iw < 320 ? 3 : 5);
  const hl = highlightX != null ? pts.find((p) => p.x === highlightX) : undefined;
  const hp = hover != null ? pts[hover] : undefined;

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const r = (e.currentTarget as SVGRectElement).getBoundingClientRect();
    const px = e.clientX - r.left + m.l;
    let best = 0;
    for (let i = 1; i < pts.length; i++) if (Math.abs(sx(pts[i].x) - px) < Math.abs(sx(pts[best].x) - px)) best = i;
    setHover(best);
  }

  return (
    <div className="wf-line" ref={ref}>
      <svg width={w} height={H} role="img" aria-label={`${yLabel} by ${xLabel}`}>
        {yTicks.map((t) => (
          <g key={t}>
            <line className="wf-grid" x1={m.l} x2={m.l + iw} y1={sy(t)} y2={sy(t)} />
            <text className="wf-axis-t" x={m.l - 8} y={sy(t)} dy="0.32em" textAnchor="end">
              {yFormat(t)}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t} className="wf-axis-t" x={sx(t)} y={m.t + ih + 18} textAnchor="middle">
            {fmtX(t)}
          </text>
        ))}
        <text className="wf-axis-l" x={m.l + iw} y={H - 4} textAnchor="end">
          {xLabel}
        </text>
        <path className="wf-line-area" data-tone={tone} d={area} />
        <path className="wf-line-path" data-tone={tone} d={d} />
        {hl && (
          <g>
            <circle className="wf-line-dot" data-tone={tone} cx={sx(hl.x)} cy={sy(hl.y)} r={5} />
            {highlightLabel && (
              <text className="wf-line-hl" x={sx(hl.x)} y={sy(hl.y) - 12} textAnchor={sx(hl.x) > m.l + iw - 90 ? "end" : "middle"}>
                {highlightLabel}
              </text>
            )}
          </g>
        )}
        {!hl && (
          <circle className="wf-line-dot" data-tone={tone} cx={sx(pts[pts.length - 1].x)} cy={sy(pts[pts.length - 1].y)} r={4} />
        )}
        {hp && (
          <g aria-hidden>
            <line className="wf-cross" x1={sx(hp.x)} x2={sx(hp.x)} y1={m.t} y2={m.t + ih} />
            <circle className="wf-line-dot" data-tone={tone} cx={sx(hp.x)} cy={sy(hp.y)} r={4.5} />
          </g>
        )}
        <rect
          x={m.l}
          y={m.t}
          width={iw}
          height={ih}
          fill="transparent"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      {hp && (
        <div
          className="wf-line-tip"
          style={{ left: Math.min(Math.max(sx(hp.x), 70), w - 70), top: Math.max(0, sy(hp.y) - 58) }}
          role="status"
        >
          <strong>{yFormat(hp.y)}</strong>
          <span>
            {xLabel} {fmtX(hp.x)}
          </span>
        </div>
      )}
    </div>
  );
}

function niceMax(v: number): number {
  if (!(v > 0)) return 1;
  if (v <= 1 && v > 0.5) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const s = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return s * p;
}
/** A clean tick step near the raw one: 1, 2, 2.5 or 5 times a power of ten. */
function niceStep(raw: number): number {
  if (!(raw > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / p;
  return (n < 1.5 ? 1 : n < 2.25 ? 2 : n < 3.5 ? 2.5 : n < 7.5 ? 5 : 10) * p;
}
function tickXs(xs: number[], want: number): number[] {
  const u = [...new Set(xs)].sort((a, b) => a - b);
  if (u.length <= want) return u;
  const out: number[] = [];
  for (let i = 0; i < want; i++) out.push(u[Math.round((i * (u.length - 1)) / (want - 1))]);
  return [...new Set(out)];
}
const xf = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
function fmtX(x: number) {
  return xf.format(x);
}

/** The judge's confusion: the examiner's label down, the judge's verdict across. */
export function Confusion({ cells }: { cells: { label: "correct" | "misread"; verdict: "correct" | "close" | "wrong"; n: number }[] }) {
  const rows: ("correct" | "misread")[] = ["correct", "misread"];
  const cols: ("correct" | "close" | "wrong")[] = ["correct", "close", "wrong"];
  const get = (r: string, c: string) => cells.find((x) => x.label === r && x.verdict === c)?.n ?? 0;
  const rowSum = (r: string) => cols.reduce((s, c) => s + get(r, c), 0);
  const note = (r: string, c: string) =>
    r === "correct" && c === "wrong" ? "false alarm" : r === "misread" && c !== "correct" ? "caught" : r === "misread" ? "missed" : null;
  const pf = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });
  const nf = new Intl.NumberFormat("en");
  return (
    <div className="wf-conf" role="table" aria-label="The judge's verdicts against the examiner's labels">
      <div className="wf-conf-row wf-conf-head" role="row">
        <span role="columnheader" className="wf-conf-corner">
          Examiner ↓ Judge →
        </span>
        {cols.map((c) => (
          <span key={c} role="columnheader">
            {c === "wrong" ? "not yet" : c}
          </span>
        ))}
      </div>
      {rows.map((r) => {
        const tot = rowSum(r) || 1;
        return (
          <div key={r} className="wf-conf-row" role="row">
            <span role="rowheader" className="wf-conf-rh">
              {r === "correct" ? "read correctly" : "misread"}
            </span>
            {cols.map((c) => {
              const n = get(r, c);
              const share = n / tot;
              const step = Math.min(8, Math.round(share * 8));
              const nt = note(r, c);
              return (
                <span key={c} role="cell" className="wf-conf-cell" data-step={step} tabIndex={0} title={`${nf.format(n)} clips, ${pf.format(share * 100)}% of the ${r === "correct" ? "correct readings" : "misreads"}`}>
                  <strong>{pf.format(share * 100)}%</strong>
                  <span className="wf-conf-n">{nf.format(n)} clips</span>
                  {nt ? <span className="wf-conf-note">{nt}</span> : null}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/** A heat table: rows by columns, one blue ramp light to dark, the value printed in every cell. */
export function Heat({
  rows,
  cols,
  cell,
  corner,
  max = 1,
}: {
  rows: { key: string; label: string; sub?: string | null; tone: Tone; tag?: string }[];
  cols: { key: string; label: string }[];
  cell: (row: string, col: string) => { v: number | null; display: string | null; tip?: string } | null;
  corner: string;
  max?: number; // the value the darkest step stands for; the caption says it
}) {
  return (
    <div className="wf-tv-scroll">
      <p className="wf-swipe" aria-hidden>
        Swipe for numbers →
      </p>
      <table className="wf-heat">
        <thead>
          <tr>
            <th scope="col" className="wf-heat-corner wf-sticky">
              {corner}
            </th>
            {cols.map((c) => (
              <th key={c.key} scope="col">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row" className="wf-sticky">
                <span className="wf-bar-key" aria-hidden data-tone={r.tone} data-tag={r.tag ? "on" : undefined} />
                {r.label}
                {r.tag ? <span className="wf-tag">{r.tag}</span> : null}
                {r.sub ? <span className="wf-th-sub">{r.sub}</span> : null}
              </th>
              {cols.map((c) => {
                const x = cell(r.key, c.key);
                if (!x) return <td key={c.key} className="wf-heat-na">·</td>;
                if (x.v == null) return <td key={c.key} className="wf-heat-na"><span className="wf-measuring">measuring</span></td>;
                const step = Math.min(8, Math.max(0, Math.round((x.v / (max || 1)) * 8)));
                return (
                  <td key={c.key} className="wf-heat-cell" data-step={step} title={x.tip}>
                    {x.display}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A segmented control for the chart filters (one row above the charts). */
export function Seg<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { v: T; label: string }[];
  onChange: (v: T) => void;
}) {
  if (options.length < 2) return null;
  return (
    <div className="wf-seg" role="radiogroup" aria-label={label}>
      <span className="wf-seg-l">{label}</span>
      {options.map((o) => (
        <button key={o.v} type="button" role="radio" aria-checked={o.v === value} className="wf-seg-b" onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
