"use client";
// Lane A's stub for chapter 6 (lane C replaces this file): the caption as a card, and /wispr-flow live underneath.
import type { ChapterModule, InfoProps } from "../types";
import { CaptionCard } from "../caption-card";
import { still } from "../content";

function Info(_: InfoProps) {
  return <CaptionCard n={6} />;
}

export default {
  Info,
  wide: true,
  live: {
    src: "/wispr-flow",
    w: 1440,
    h: 900,
    frame: "screen",
    label: "Live: Learner Mode for Wispr Flow",
    open: [{ href: "/wispr-flow", text: "Open Learner Mode" }],
    still: still(6),
  },
} satisfies ChapterModule;
