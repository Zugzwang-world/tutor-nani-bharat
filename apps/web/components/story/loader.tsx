"use client";
// The story runs in the browser only (it reads the window's size, ?chapter=N and the scroll), so it is loaded with
// ssr: false, which Next allows only inside a Client Component (node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md).
import dynamic from "next/dynamic";
import type { WfData } from "@/components/wispr-flow/data";

const StoryApp = dynamic(() => import("./story-app"), {
  ssr: false,
  loading: () => (
    <div className="sty-boot" role="status">
      <p>Tutor Nani Bharat</p>
    </div>
  ),
});

export function StoryLoader({ wf }: { wf: WfData }) {
  return <StoryApp wf={wf} />;
}
