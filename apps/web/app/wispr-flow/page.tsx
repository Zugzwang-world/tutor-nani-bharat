import type { Metadata } from "next";
import { REAL } from "@/components/wispr-flow/data";
import { WisprFlowView } from "@/components/wispr-flow/view";

// The payoff screen for Wispr Flow: Kid Bench, the Kid Learner Model, the Learner Judge, Kid Guard, the replay at
// scale and what Flow can ship. Static: every number is read from content/*.json at build time.
export const metadata: Metadata = {
  title: "Learner Mode for Wispr Flow · Tutor Nani Bharat",
  description: "Dictation writes the word a child meant. Learner Mode also checks whether he said it: Kid Bench, the Kid Learner Model, the Learner Judge and Kid Guard.",
};

export default function WisprFlowPage() {
  return <WisprFlowView real={REAL} />;
}
