import type { Metadata } from "next";
import { CaptureBench } from "@/components/wispr-flow/capture";

// The capture page for the Wispr Flow sample (TN-02 5.6): it logs each paste with its clip id and timestamps, and
// sends nothing to Nani.
export const metadata: Metadata = {
  title: "Wispr Flow sample · capture",
  robots: { index: false, follow: false },
};

export default function WisprFlowBenchPage() {
  return <CaptureBench />;
}
