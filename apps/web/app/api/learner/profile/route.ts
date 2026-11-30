// GET /api/learner/profile?child=aarav: the child's Learner Mode word profile (TN-02 5.5), computed from his stored
// checks: {child, checks (latest 50), mastered, inProgress, snapsCaught, practice, dictionary} plus `says` (how he says
// the words he is still learning), `plannerLine` (for the Lessons agent) and `checked`. `dictionary` is his section of
// Flow's Dictionary. The /wispr-flow live strip polls it. Works without keys from the in-memory store.
import { CHILD_ID } from "@/lib/config";
import { childOf, loadProfile } from "@/lib/learner/store";

export const maxDuration = 30;

export async function GET(req: Request) {
  const child = childOf(new URL(req.url).searchParams.get("child"), CHILD_ID);
  try {
    return Response.json(await loadProfile(child), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(`[learner] profile failed: ${(e as Error).message}`);
    return Response.json({ ok: false, error: (e as Error).message }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
