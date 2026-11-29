// Focus home (TN-01, brief 5.1 and trap 6). Flow pastes into the focused text field, so Nani's line box keeps the
// cursor: after every send, after a paw turn, when the presenter drawer closes, when the window regains focus and
// when the Flow key is seen. It never takes the focus from another text field the person chose (the chat composer
// on the stage) or from an open dialog. On a phone or tablet it does nothing: a focused box pops the keyboard up
// over the paw. Client-only.
import { isTouchDevice } from "./dictation";

/** The attribute that marks Nani's line box (one per page). */
export const LINE_ATTR = "data-nani-line";

/** A text field: the space bar and the stage shortcuts leave its keys alone. */
export function isTextField(el: Element | EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || el.isContentEditable;
}

/** This element is Nani's line box. */
export function isNaniLine(el: Element | EventTarget | null): boolean {
  return el instanceof HTMLElement && el.hasAttribute(LINE_ATTR);
}

/** Give Nani's line box the cursor, unless the person is in another text field or a dialog. True if it has it. */
export function focusHome(): boolean {
  if (typeof document === "undefined" || isTouchDevice()) return false;
  const box = document.querySelector<HTMLInputElement>(`[${LINE_ATTR}]`);
  if (!box || box.disabled) return false;
  const a = document.activeElement;
  if (a === box) return true;
  if (a && isTextField(a)) return false;
  if (a instanceof HTMLElement && a.closest('[role="dialog"], [aria-modal="true"]')) return false;
  box.focus({ preventScroll: true });
  return document.activeElement === box;
}
