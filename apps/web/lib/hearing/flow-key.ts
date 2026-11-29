// The Flow key, best effort (TN-01, brief 5.1, OPEN 24). The child's Flow shortcut is Caps Lock first, then a
// mouse side button. Flow may swallow the key before the browser sees it, so nothing may ever rely on this: it only
// shows that Nani is listening, stops her if she is talking (barge-in) and times key to paste.
//
// Either Flow mode works (brief C1): hands-free is press, press; push-to-talk is hold, release. Events are never
// paired: on macOS Chrome, Caps Lock fires keydown when the lock turns on and keyup when it turns off, so one press
// gives one event. Every event counts as "the key was used". Mouse buttons 3 and 4 are Back and Forward in Chrome:
// their default is prevented so the page never navigates. Client-only.
import { naniLog } from "@/lib/nani-log";

const SIDE_BUTTONS = new Set([3, 4]);

/** Watch the page for the Flow key. `onKey(down)` runs for each event the page sees. Returns a stop function. */
export function watchFlowKey(onKey: (down: boolean) => void): () => void {
  const key = (down: boolean) => (e: KeyboardEvent) => {
    if (e.code !== "CapsLock" && e.key !== "CapsLock") return;
    if (e.repeat) return;
    naniLog({ t: "flowKey", down });
    onKey(down);
  };
  const mouse = (down: boolean) => (e: MouseEvent) => {
    if (!SIDE_BUTTONS.has(e.button)) return;
    e.preventDefault(); // Chrome goes Back or Forward on mouseup otherwise
    naniLog({ t: "flowKey", down });
    onKey(down);
  };
  const swallow = (e: MouseEvent) => {
    if (SIDE_BUTTONS.has(e.button)) e.preventDefault();
  };
  const kd = key(true);
  const ku = key(false);
  const md = mouse(true);
  const mu = mouse(false);
  window.addEventListener("keydown", kd, true);
  window.addEventListener("keyup", ku, true);
  window.addEventListener("mousedown", md, true);
  window.addEventListener("mouseup", mu, true);
  window.addEventListener("auxclick", swallow, true);
  return () => {
    window.removeEventListener("keydown", kd, true);
    window.removeEventListener("keyup", ku, true);
    window.removeEventListener("mousedown", md, true);
    window.removeEventListener("mouseup", mu, true);
    window.removeEventListener("auxclick", swallow, true);
  };
}
