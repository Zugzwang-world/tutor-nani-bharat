// POST /api/learner: Learner Mode on the cloud (TN-03 5.1, TN-02 5.3; docs/CONTRACTS.md, "Learner Mode").
//
//   Kid Guard on flowText -> trim silence (WAV) -> Scribe verbatim pass, no keyterms -> the cloud judge per target ->
//   snap -> hint -> Dictionary words -> Kid Guard on the verbatim text -> the checks go into his word profile
//
// multipart: audio (16 kHz mono WAV or WebM; never stored), flowText, targets? (JSON array), item?, lang? (en|hi|auto),
// child?. Answers LearnerResult plus `judge` ("trained", or "rule" while content/learner-judge.json is a placeholder).
// Without the ElevenLabs key: 503 "key not set" (lib/keys.ts).
import { CHILD_ID } from "@/lib/config";
import { stt } from "@/lib/eleven";
import { getLatest } from "@/lib/files";
import { ELEVEN_KEY, hasEleven, keyNotSet } from "@/lib/keys";
import { bridgePairs, defaultTargets, dictionaryFor, heardFor, hintFor, isSnap, safeTargets } from "@/lib/learner/check";
import { ITEMS, itemOf, type Item } from "@/lib/learner/features";
import { guard, guardText } from "@/lib/learner/guard";
import { judge, trained } from "@/lib/learner/judge";
import { scriptOf } from "@/lib/learner/normalize";
import { addChecks, childOf } from "@/lib/learner/store";
import { trimSilence } from "@/lib/learner/trim";
import type { GuardFlag, LearnerCheck, LearnerResult } from "@/lib/types";

export const maxDuration = 30;

const MAX_AUDIO = 10 << 20;
const STT_TIMEOUT_MS = 15_000;

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
const bad = (error: string, status = 400) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

function targetsOf(v: string): string[] | null {
  if (!v.trim()) return null;
  try {
    const j = JSON.parse(v);
    if (Array.isArray(j)) return j.filter((t) => typeof t === "string" && t.trim()).map((t: string) => t.trim().slice(0, 80)).slice(0, 5);
  } catch {
    // a bare word
  }
  return [v.trim().slice(0, 80)];
}

export async function POST(req: Request) {
  const t0 = Date.now();
  if (!hasEleven()) return keyNotSet([ELEVEN_KEY], "Key not set: Learner Mode needs ELEVENLABS_API_KEY to hear the line.");
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return bad("send multipart/form-data with audio and flowText");
  }
  const audio = form.get("audio");
  if (!(audio instanceof Blob) || audio.size < 100) return bad("audio missing");
  if (audio.size > MAX_AUDIO) return bad("audio too large", 413);
  const flowText = str(form.get("flowText")).slice(0, 2000);
  const child = childOf(form.get("child"), CHILD_ID);
  const itemIn = str(form.get("item")).toUpperCase();
  const langIn = str(form.get("lang")).toLowerCase();

  // 1. Kid Guard first, on what Flow (or the paw) wrote
  const flowGuard = await guard(flowText, { who: "child" });

  // 2. the targets: given, else today's bridge words found in Flow's text
  let targets = targetsOf(str(form.get("targets")));
  if (!targets) {
    const planner = await getLatest(child, "planner").then((f) => f.content, () => "");
    targets = defaultTargets(flowText, bridgePairs(planner));
  }
  targets = safeTargets(targets); // never echo a crude or personal target
  const lang: "en" | "hi" = langIn === "hi" || langIn === "en" ? langIn : targets.some((t) => scriptOf(t) === "devanagari") ? "hi" : "en";

  // 3. trim silence (a WAV; anything else goes as it is), 4. the verbatim pass: no keyterms, the language set
  const bytes = new Uint8Array(await audio.arrayBuffer());
  const tr = trimSilence(bytes);
  const name = (audio as File).name || "";
  const isWav = tr.audioSec !== null;
  let heardRaw: { text: string; ms: number };
  try {
    const blob = new Blob([tr.bytes as BlobPart], { type: isWav ? "audio/wav" : audio.type || "audio/webm" });
    heardRaw = await stt(blob, { filename: isWav ? "line.wav" : name || "line.webm", languageCode: lang, signal: AbortSignal.timeout(STT_TIMEOUT_MS) });
  } catch (e) {
    console.warn(`[learner] stt failed: ${(e as Error).message.slice(0, 200)}`);
    return bad("speech-to-text failed", 502);
  }

  // 6. Kid Guard on the verbatim text (with the speech measured by the trim)
  const vGuard = await guard(heardRaw.text, { who: "child", audioSec: tr.audioSec ?? undefined, speechSec: tr.speechSec ?? undefined });
  const silent = vGuard.flags.some((f) => f.detail === "near-silent");
  const verbatimForJudge = silent ? "" : heardRaw.text;

  // 5. the cloud judge per target, the snap and the hint
  let model: "trained" | "rule" = trained() ? "trained" : "rule";
  const checks: LearnerCheck[] = targets.map((target) => {
    const item: Item = (ITEMS as string[]).includes(itemIn) ? (itemIn as Item) : itemOf(target, lang);
    const j = judge({ verbatim: verbatimForJudge, target, item, lang, durationSec: tr.audioSec });
    model = j.model;
    const heard = guardText(heardFor(verbatimForJudge, target, item, lang), { who: "child" }).text_safe;
    return {
      target,
      verdict: j.verdict,
      score: Math.round(j.score * 1000) / 1000,
      heard,
      snap: isSnap(flowText, verbatimForJudge, target, item, lang),
      hint: hintFor(target, heard, j.verdict),
    };
  });

  // 7. the profile (text and verdicts only; never audio)
  const at = new Date().toISOString();
  await addChecks(child, checks.map((c) => ({ at, target: c.target, verdict: c.verdict, heard: c.heard, snap: c.snap, engine: "cloud" as const }))).catch((e) =>
    console.warn(`[learner] profile: ${(e as Error).message}`),
  );

  const flags: GuardFlag[] = [];
  for (const f of [...flowGuard.flags, ...vGuard.flags]) if (!flags.some((g) => g.kind === f.kind && g.detail === f.detail)) flags.push(f);
  const result: LearnerResult & { judge: string; trimmed: boolean } = {
    verbatim: vGuard.text_safe,
    intended: flowGuard.text_safe,
    checks,
    dictionary: dictionaryFor(checks),
    engine: "cloud",
    guard: { flags },
    ms: Date.now() - t0,
    judge: model === "trained" ? "trained" : "rule (placeholder: the cloud judge's weights are not trained yet)",
    trimmed: tr.trimmed,
  };
  console.log(`[learner] ${JSON.stringify({ child, targets: checks.length, verdicts: checks.map((c) => c.verdict), snap: checks.some((c) => c.snap), flags: flags.map((f) => f.detail), stt: heardRaw.ms, ms: result.ms, judge: model })}`);
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
