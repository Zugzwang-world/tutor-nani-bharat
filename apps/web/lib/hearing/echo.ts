// The echo guard (TN-01, brief 5.1). In Flow's hands-free mode the mic stays open while Nani talks, so Flow can
// hear her through the speakers and paste her own words into Aarav's box. Drop a dictation whose words mostly match,
// in order, what Nani said while she was talking or just after.
//
// Nani's method is "say the word back for him to repeat", so a short line that repeats her ("Moon!", "M for
// Mango") is the right answer, never an echo: only a dictation of MIN_WORDS words or more can be dropped.
// Framework-free; the line box owns one per page.

const MIN_WORDS = 4;
/** The share of the dictation's words, in order, that must come from what Nani said. */
const MATCH = 0.85;
/** After she stops talking, a paste this soon can still be her echo (Flow is still turning it into text). */
const TAIL_MS = 3000;
/** Her sentences older than this are forgotten. */
const KEEP_MS = 30_000;

/** Lowercase words, accents and punctuation removed. */
export function words(s: string): string[] {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

/** Length of the longest common subsequence of two word lists. */
function lcs(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  let prev = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array<number>(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    prev = cur;
  }
  return prev[b.length];
}

export class EchoGuard {
  private said: { words: string[]; at: number }[] = [];
  private talking = false;
  private quietAt = -Infinity;

  /** A sentence of Nani's started playing. */
  naniSaid(text: string): void {
    const now = performance.now();
    this.said = this.said.filter((s) => now - s.at < KEEP_MS);
    this.said.push({ words: words(text), at: now });
  }

  /** Nani started or stopped talking (her reply, a fallback line or a reminder). */
  naniTalking(on: boolean): void {
    if (this.talking && !on) this.quietAt = performance.now();
    this.talking = on;
  }

  get isTalking(): boolean {
    return this.talking;
  }

  /** True when this dictation is most likely Nani's own voice, heard back through Flow. */
  isEcho(text: string): boolean {
    const w = words(text);
    if (w.length < MIN_WORDS) return false;
    const now = performance.now();
    if (!this.talking && now - this.quietAt > TAIL_MS) return false;
    const heard = this.said.filter((s) => now - s.at < KEEP_MS).flatMap((s) => s.words);
    return lcs(w, heard) / w.length >= MATCH;
  }
}
