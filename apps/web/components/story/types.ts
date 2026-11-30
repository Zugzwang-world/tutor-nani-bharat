import type { ComponentType } from "react";
import type { WfData } from "@/components/wispr-flow/data";

export type LiveSpec = {
  src: string; // a path in this app, for example "/stage"
  w: number; // the size the page is laid out at inside the iframe
  h: number;
  frame: "screen" | "phone";
  label: string; // for example "Live: the stage"
  open: { href: string; text: string }[]; // full-screen links, opened in a new tab
  still?: string; // a file under /story/stills/, shown on phones for a "screen" panel
};

export type InfoProps = { active: boolean; wf: WfData };

export type ChapterModule = {
  Info: ComponentType<InfoProps>; // the infographic; active is true while the chapter is in view
  Live?: ComponentType<InfoProps>; // a native live panel (chapters 4 and 6), used when there is no iframe
  live?: LiveSpec; // an iframe live panel
  wide?: boolean; // the live panel takes the full width under the infographic
  doIt?: { label: string; run: (frame: HTMLIFrameElement) => Promise<void> }[]; // "Do it for me" steps, in order
};
// Every chapter folder's index.tsx: export default { ... } satisfies ChapterModule;
