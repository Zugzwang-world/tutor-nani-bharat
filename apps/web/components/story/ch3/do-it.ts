// "Do it for me" for the live chapters (3 and 5). The iframe is this app's own page, so the story acts on its document:
// the same selectors the self-test uses (scripts/selftest/stage-page.mjs: BOX, "Tap to wake Nani").
// DO_IT_LIVE is the one switch: false ships the lines as "Try saying" chips only.
// Off for TN-05: the mechanics passed in the real frame with every write blocked (POST /api/turn and /api/chat went out
// with the right line), but the one live send waited on the recorded production run and could not happen before the
// merge cut-off. Set it to true once one live send has gone through.

export const DO_IT_LIVE = false;
export const NEEDS_LIVE = "needs the live link";

const BOX = `[aria-label="Aarav's line"]`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** React has attached its handlers to this element (before hydration a click or Enter does nothing). */
const hydrated = (el: Element) => Object.keys(el).some((k) => k.startsWith("__reactProps"));

/** Wait for a selector in the iframe's document, hydrated (the page may still be loading). */
export async function waitFor<T extends Element>(frame: HTMLIFrameElement, sel: string, ms = 15000): Promise<T> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const el = frame.contentDocument?.querySelector<T>(sel);
    if (el && hydrated(el)) return el;
    await sleep(150);
  }
  throw new Error("The live page did not open in time");
}

/** Chapter 3: wake Nani if she sleeps, put the line into her box and send it with Enter. */
export async function sendLine(frame: HTMLIFrameElement, line: string): Promise<void> {
  const box = await waitFor<HTMLInputElement>(frame, BOX);
  const doc = frame.contentDocument!;
  const win = frame.contentWindow as (Window & typeof globalThis) | null;
  if (!win) throw new Error("The live page is not open");
  const wake = doc.querySelector<HTMLButtonElement>(".stg-wake");
  if (wake) {
    wake.click();
    const t0 = Date.now();
    while (Date.now() - t0 < 4000 && doc.querySelector(".stg-wake")) await sleep(100);
  }
  const el = doc.querySelector<HTMLInputElement>(BOX) ?? box;
  el.focus();
  el.value = line; // the box is uncontrolled: the send reads el.value
  el.dispatchEvent(new win.InputEvent("input", { bubbles: true, inputType: "insertText", data: line }));
  el.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true, cancelable: true }));
  const t0 = Date.now();
  while (Date.now() - t0 < 3000 && el.value) await sleep(100);
  if (el.value) throw new Error("Nani's box did not send");
}

/** Chapter 5: tap the parent's line in the chat's "Try saying" row, then Send. */
export async function tapChatLine(frame: HTMLIFrameElement, line: string): Promise<void> {
  await waitFor(frame, "[data-tg-composer]");
  const doc = frame.contentDocument!;
  const chip = [...doc.querySelectorAll<HTMLButtonElement>("[data-tg-composer] button")].find((b) => b.textContent?.trim() === line);
  if (!chip) throw new Error("The water line is not in the chat");
  chip.click();
  const t0 = Date.now();
  let send: HTMLButtonElement | null = null;
  while (Date.now() - t0 < 3000) {
    send = doc.querySelector<HTMLButtonElement>(`[data-tg-composer] button[aria-label="Send"]`);
    if (send && !send.disabled) break;
    await sleep(100);
  }
  if (!send || send.disabled) throw new Error("The chat's Send did not turn on");
  send.click();
}
