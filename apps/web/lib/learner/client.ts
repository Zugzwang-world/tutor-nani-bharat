// The browser's Learner Mode client (TN-03 5.1). CONTRACT STUB from lane/contract3: the interface is fixed; lane L2
// writes the body: try the on-device service (http://127.0.0.1:8765/check) first with a short timeout, then the
// cloud route POST /api/learner. Never throws; null when neither answered.
import type { LearnerResult } from "../types";

export interface LearnerRequest {
  audio?: Blob; // 16 kHz mono WAV or WebM of the child's line; never stored
  flowText: string; // what Flow (or the paw) wrote
  targets?: string[]; // the words to check; default: today's bridge words found in flowText
  lang?: "en" | "hi" | "auto";
  child?: string; // default "aarav"
  signal?: AbortSignal;
}

export async function checkLearner(req: LearnerRequest): Promise<LearnerResult | null> {
  void req;
  return null;
}
