"use client";
// Lane A's stub for chapter 3 (lane B replaces this file): the caption as a card, plus its links.
import type { ChapterModule, InfoProps } from "../types";
import { CaptionCard } from "../caption-card";

function Info(_: InfoProps) {
  return <CaptionCard n={3} />;
}

export default { Info } satisfies ChapterModule;
