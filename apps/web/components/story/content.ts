// The story's words, read from content/story/story.json (never typed here), plus the buttons each chapter shows
// (TN-05 section 6) and where its still lives.
import raw from "../../../../content/story/story.json";

export const STORY = raw;
export type Link = { text: string; href: string };

export const caption = (n: number): string => (STORY.captions as Record<string, string>)[String(n)] ?? "";
export const kicker = (n: number): string => `${String(n).padStart(2, "0")} · ${STORY.chapters[n - 1]?.rail ?? ""}`;
export const external = (href: string) => /^https?:/.test(href);

/** The open buttons beside each chapter's headline (section 6). Every one opens in a new tab. */
export const BUTTONS: Record<number, Link[]> = {
  2: [{ text: "Open Nani", href: "/toy" }, { text: "Open the wall", href: "/home-base" }],
  3: [{ text: "Open the stage", href: "/stage" }],
  4: [{ text: "Open Learner Mode", href: "/wispr-flow" }, { text: "Try it on the stage", href: "/stage?shadow=1" }],
  5: [{ text: "Open the parents' chat", href: "/" }, { text: "Open the report (the stage, then 📈)", href: "/stage" }],
  6: [{ text: "Open Learner Mode", href: "/wispr-flow" }],
};

/** One still per chapter 2 to 6: the landing's montage and the phone's stand-in for a "screen" panel. */
export const still = (n: number) => `/story/stills/ch${n}.jpg`;

/** True in a build made with the public Supabase keys (the live link); "Do it for me" is off without them. */
export const LIVE_BUILD = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
