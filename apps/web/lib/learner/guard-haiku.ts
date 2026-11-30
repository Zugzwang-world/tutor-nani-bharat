// Kid Guard's one Claude Haiku check for borderline text (server only; loaded by guard() with a dynamic import, so the
// SDK never ships to the browser). One request, no retries, no temperature (Haiku 5.5 rejects it), thinking off,
// effort from the config, capped at 1.5 s. Model and key name come from brain.providers.anthropic in the config. Any
// failure (no key, a timeout, bad JSON) returns null and guard() keeps the synchronous result.
import Anthropic from "@anthropic-ai/sdk";
import { brainSettings } from "../config";
import { keyValue } from "../keys";

export const HAIKU_CAP_MS = 1500;

let client: Anthropic | null = null;

const SYSTEM =
  "You screen a child's speech transcript (Hindi, English or Hinglish, any script) before anyone sees it. " +
  "For each listed word, say whether, in this sentence, it is a crude, sexual or abusive word or a misspelling of one. " +
  "Ordinary words, names, animals, food, numbers and play words are not. Reply with JSON only: {\"crude\": [true or false, ...]} in the order given.";

/** One verdict per word (true: crude), or null when the check could not run. */
export async function haikuCrude(sentence: string, words: string[]): Promise<boolean[] | null> {
  const s = brainSettings("anthropic");
  const key = keyValue(s.keyEnv);
  if (!key || !words.length) return null;
  client ??= new Anthropic({ apiKey: key, maxRetries: 0, timeout: HAIKU_CAP_MS });
  try {
    const m = await client.messages.create(
      {
        model: s.model,
        max_tokens: 60,
        system: SYSTEM,
        messages: [{ role: "user", content: `Sentence: ${JSON.stringify(sentence.slice(0, 400))}\nWords: ${JSON.stringify(words.slice(0, 8))}` }],
        ...(s.thinking === "off" ? { thinking: { type: "disabled" as const } } : {}),
        ...(s.effort ? { output_config: { effort: s.effort as NonNullable<Anthropic.OutputConfig["effort"]> } } : {}),
      },
      { signal: AbortSignal.timeout(HAIKU_CAP_MS) },
    );
    const text = m.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { crude?: unknown };
    const list = j.crude;
    if (!Array.isArray(list)) return null;
    return words.map((_, i): boolean => list[i] === true);
  } catch {
    return null;
  }
}
