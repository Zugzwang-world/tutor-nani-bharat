// Kid Guard (TN-03 4.4): screens what a child's speech turns into before anyone sees it, and Nani's own replies.
// CONTRACT STUB from lane/contract3: the interface is fixed; lane L2 replaces the body (word list as hashes,
// hallucination heuristics, personal details, and a Claude Haiku check only for borderline text). Until then it
// passes text through unchanged. Server and browser safe: no Node-only imports in guardText.
import type { GuardResult } from "../types";

export interface GuardOptions {
  who?: "child" | "nani"; // whose words; "nani" applies the word list and the topic rules only
  audioSec?: number; // the clip's length, when the text came from audio
  speechSec?: number; // seconds of detected speech in it, when known (hallucination check)
}

/** The synchronous checks (word list, hallucination heuristics, personal details). Never throws. */
export function guardText(text: string, opts: GuardOptions = {}): GuardResult {
  void opts;
  return { text_safe: text, flags: [] };
}

/** guardText, plus a Claude Haiku check when the synchronous checks call the text borderline (server only). */
export async function guard(text: string, opts: GuardOptions = {}): Promise<GuardResult> {
  return guardText(text, opts);
}
