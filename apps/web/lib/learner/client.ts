// The browser's Learner Mode client (TN-03 5.1; docs/CONTRACTS.md, "The learner client"). The on-device service first
// (GET http://127.0.0.1:8765/health once per page, 300 ms, cached; then POST /check, 3 s), else the cloud route
// POST /api/learner. An on-device result is recorded in the profile through /api/learner/record. When Flow wrote
// Devanagari for an English target, the text is transliterated (normalize.ts) before anyone matches it. Never throws;
// null when neither answered (no keys, offline, no audio). The turn never waits for it (TN-02 C6).
import type { LearnerResult } from "../types";
import { scriptOf, toRoman } from "./normalize";

export interface LearnerRequest {
  audio?: Blob; // 16 kHz mono WAV or WebM of the child's line; never stored
  flowText: string; // what Flow (or the paw) wrote
  targets?: string[]; // the words to check; default: today's bridge words found in flowText
  lang?: "en" | "hi" | "auto";
  child?: string; // default "aarav"
  signal?: AbortSignal;
}

export const ON_DEVICE = "http://127.0.0.1:8765";
const HEALTH_MS = 300;
const CHECK_MS = 3000;
const CLOUD_MS = 20_000;

let health: Promise<boolean> | null = null;

/** Is the on-device service up? Asked once per page. */
export function onDeviceUp(): Promise<boolean> {
  health ??= fetch(`${ON_DEVICE}/health`, { signal: AbortSignal.timeout(HEALTH_MS) })
    .then(async (r) => r.ok && ((await r.json().catch(() => null)) as { ok?: boolean } | null)?.ok === true)
    .catch(() => false);
  return health;
}

function anySignal(a: AbortSignal | undefined, ms: number): AbortSignal {
  const t = AbortSignal.timeout(ms);
  return a ? AbortSignal.any([a, t]) : t;
}

function formOf(req: LearnerRequest, flowText: string): FormData {
  const fd = new FormData();
  const wav = req.audio!.type.includes("wav");
  fd.append("audio", req.audio!, wav ? "line.wav" : "line.webm");
  fd.append("flowText", flowText);
  if (req.targets?.length) fd.append("targets", JSON.stringify(req.targets));
  fd.append("lang", req.lang ?? "auto");
  fd.append("child", req.child ?? "aarav");
  return fd;
}

const isResult = (j: unknown): j is LearnerResult => !!j && typeof j === "object" && Array.isArray((j as LearnerResult).checks);

export async function checkLearner(req: LearnerRequest): Promise<LearnerResult | null> {
  try {
    if (!req.audio || req.audio.size < 100) return null;
    // Flow in Devanagari for English words: match in Roman (Hindi checks keep the script)
    const flowText = req.lang !== "hi" && scriptOf(req.flowText) !== "roman" && scriptOf(req.flowText) !== "empty" ? toRoman(req.flowText) : req.flowText;
    if (await onDeviceUp()) {
      try {
        const r = await fetch(`${ON_DEVICE}/check`, { method: "POST", body: formOf(req, flowText), signal: anySignal(req.signal, CHECK_MS) });
        const j = r.ok ? await r.json().catch(() => null) : null;
        if (isResult(j)) {
          fetch("/api/learner/record", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ result: j, child: req.child ?? "aarav" }),
          }).catch(() => {});
          return j;
        }
      } catch {
        // fall through to the cloud
      }
    }
    if (req.signal?.aborted) return null;
    const r = await fetch("/api/learner", { method: "POST", body: formOf(req, flowText), signal: anySignal(req.signal, CLOUD_MS) });
    if (!r.ok) return null; // 503 "key not set", 4xx, 5xx: no check this time
    const j = await r.json().catch(() => null);
    return isResult(j) ? j : null;
  } catch {
    return null;
  }
}
