// POST /api/learner/record: stores an on-device Learner Mode result in the child's word profile (the cloud route stores
// its own). JSON {result: LearnerResult, child?}. Text and verdicts only, never audio; `heard` goes through Kid Guard
// again. No key needed (the no-keys mode keeps it in memory). Answers {ok, stored}.
import { CHILD_ID } from "@/lib/config";
import { guardText } from "@/lib/learner/guard";
import type { StoredCheck } from "@/lib/learner/profile";
import { addChecks, childOf } from "@/lib/learner/store";
import type { LearnerEngine, LearnerVerdict } from "@/lib/types";

const VERDICTS: LearnerVerdict[] = ["correct", "close", "wrong"];
const bad = (error: string) => Response.json({ ok: false, error }, { status: 400, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { result?: { checks?: unknown; engine?: unknown }; child?: unknown } | null;
  const checks = body?.result?.checks;
  if (!Array.isArray(checks)) return bad("send {result: LearnerResult, child?}");
  const child = childOf(body?.child, CHILD_ID);
  const engine: LearnerEngine = body?.result?.engine === "cloud" ? "cloud" : "on-device";
  const at = new Date().toISOString();
  const rows: StoredCheck[] = [];
  for (const c of checks.slice(0, 10) as Record<string, unknown>[]) {
    if (!c || typeof c.target !== "string" || !c.target.trim() || !VERDICTS.includes(c.verdict as LearnerVerdict)) continue;
    rows.push({
      at,
      target: guardText(c.target.trim().slice(0, 80), { who: "child" }).text_safe,
      verdict: c.verdict as LearnerVerdict,
      heard: guardText(typeof c.heard === "string" ? c.heard.slice(0, 200) : "", { who: "child" }).text_safe,
      snap: c.snap === true,
      engine,
    });
  }
  if (!rows.length) return bad("no valid checks");
  try {
    await addChecks(child, rows);
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
  return Response.json({ ok: true, stored: rows.length }, { headers: { "Cache-Control": "no-store" } });
}
