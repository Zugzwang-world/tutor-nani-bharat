import type { Metadata } from "next";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { REAL } from "@/components/wispr-flow/data";
import { StoryLoader } from "@/components/story/loader";

// `/story`: the whole pitch on one scrolling page (TN-05). Six chapters, each a headline, one sentence, an
// infographic and a live panel that is a page of this app. The page itself never resets and never spends.
// The numbers come from content/*.json at build time (REAL), the words from content/story/story.json.
const head = Bricolage_Grotesque({ variable: "--sty-f-head", subsets: ["latin"], display: "swap" });
const body = IBM_Plex_Sans({ variable: "--sty-f-body", subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });
const mono = IBM_Plex_Mono({ variable: "--sty-f-mono", subsets: ["latin"], weight: ["400", "500", "600"], display: "swap" });

export const metadata: Metadata = {
  title: "The story · Tutor Nani Bharat",
  description: "An AI grandma who teaches children English through Hindi, by voice and play. One page, six chapters, every panel live.",
};

export default function StoryPage() {
  return (
    <div className={`sty-fonts ${head.variable} ${body.variable} ${mono.variable}`}>
      <StoryLoader wf={REAL} />
    </div>
  );
}
