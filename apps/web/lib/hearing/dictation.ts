// Telling dictation from typing (TN-01, docs/CONTRACTS.md "Telling dictation from typing").
// One framework-free module, used by Nani's line box (components/hearing/) and the chat composer (components/chat/).
//
// Wispr Flow writes by pasting its transcript into the focused field, once, through the clipboard. A person typing
// sends a key per character. So, on a desktop, an insertion is a dictation when:
//   - its inputType is insertFromPaste, insertFromDrop or insertReplacementText, or
//   - it is any other insert… with no plain typing key in about the previous 100 ms.
// A plain typing key is one printable character without Cmd or Ctrl (Option is allowed: on a Mac it types
// characters such as "é" or "π"), a dead key, or a key pressed while an input method composes. A Flow paste is
// Cmd+V, which is not a typing key.
// A short value poll is the safety net for insertions that fire no input event; those come with inputType "poll".
// A value set from code (React state) also shows up there: a caller that fills its own field should ignore "poll".
//
// On a touch device there are no reliable key events: touchRule "any" counts every insertion as a dictation (Nani's
// box); "multiword" counts an insertion of two or more words in one input event (the composer: the Flow keyboard
// and the Flow Bubble insert the whole transcript at once).
//
// What happens next belongs to the caller (auto-send, a countdown). Client-only.

export interface InsertInfo {
  /** performance.now() in ms, rounded (the page log's clock). */
  at: number;
  /** The InputEvent's inputType, or "poll" for an insertion the value poll found. */
  inputType: string;
  /** The inserted text (not the whole value). */
  text: string;
  /** Not typed key by key: Flow's paste, a drop, a phone keyboard's insert. */
  dictation: boolean;
}

export interface WatchOptions {
  /** Touch devices only (see isTouchDevice): "any" (default) or "multiword". */
  touchRule?: "any" | "multiword";
}

type Field = HTMLInputElement | HTMLTextAreaElement;

/** A plain typing key this recently before an insert makes it typing. */
const TYPING_WINDOW_MS = 100;
/** The value poll, for insertions that fire no input event. */
const POLL_MS = 250;
const PASTE_TYPES = new Set(["insertFromPaste", "insertFromDrop", "insertReplacementText", "insertFromPasteAsQuotation"]);
/** Insertions that carry no words: never a dictation. */
const BREAK_TYPES = new Set(["insertLineBreak", "insertParagraph"]);

/** A phone or tablet: a coarse primary pointer and no hover. */
export function isTouchDevice(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(hover: none) and (pointer: coarse)").matches;
}

/** One printable character without Cmd or Ctrl, a dead key, or a key during composition. */
export function isTypingKey(e: KeyboardEvent): boolean {
  if (e.isComposing || e.key === "Process" || e.key === "Dead") return true;
  if (e.key.length !== 1 && !isOneChar(e.key)) return false;
  if (e.metaKey) return false;
  // AltGr (Ctrl+Alt on Windows layouts) types characters too.
  if (e.ctrlKey && !(e.getModifierState?.("AltGraph") ?? false)) return false;
  return true;
}

/** One user-perceived character (an emoji or a combined letter is more than one UTF-16 unit). */
function isOneChar(s: string): boolean {
  return s.length > 1 && s.length <= 4 && [...s].length === 1;
}

/** The text that went into `next` compared with `prev`: the part between their common prefix and suffix. */
export function insertedText(prev: string, next: string): string {
  let a = 0;
  const max = Math.min(prev.length, next.length);
  while (a < max && prev[a] === next[a]) a++;
  let b = 0;
  while (b < max - a && prev[prev.length - 1 - b] === next[next.length - 1 - b]) b++;
  return next.slice(a, next.length - b);
}

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Watch one field. Calls onInsert for every insertion (the inserted text, not the whole value). */
export function watchDictation(el: Field, onInsert: (i: InsertInfo) => void, opts: WatchOptions = {}): { dispose(): void } {
  const touchRule = opts.touchRule ?? "any";
  let lastTypingKeyAt = -Infinity;
  let last = el.value;

  const isDictation = (inputType: string, text: string, now: number): boolean => {
    if (BREAK_TYPES.has(inputType) || !text.trim()) return false;
    if (isTouchDevice()) return touchRule === "any" ? true : wordCount(text) >= 2;
    if (PASTE_TYPES.has(inputType)) return true;
    if (inputType === "poll") return true;
    return now - lastTypingKeyAt > TYPING_WINDOW_MS;
  };

  const report = (inputType: string, text: string) => {
    const now = performance.now();
    onInsert({ at: Math.round(now), inputType, text, dictation: isDictation(inputType, text, now) });
  };

  // beforeinput gives the selection the insertion replaces, so a paste over selected text is still exact.
  let before: { value: string; start: number; end: number } | null = null;

  const onKeyDown = (e: KeyboardEvent) => {
    if (isTypingKey(e)) lastTypingKeyAt = performance.now();
  };
  const onBeforeInput = () => {
    const start = el.selectionStart ?? el.value.length;
    before = { value: el.value, start, end: el.selectionEnd ?? start };
  };
  const onInput = (e: Event) => {
    const prev = last;
    const next = el.value;
    last = next;
    const b = before;
    before = null;
    const ie = e as InputEvent;
    const inputType = typeof ie.inputType === "string" && ie.inputType ? ie.inputType : "insertText";
    if (!inputType.startsWith("insert")) return;
    let text = "";
    if (b && b.value === prev) {
      const len = next.length - (prev.length - (b.end - b.start));
      if (len > 0) text = next.slice(b.start, b.start + len);
    }
    if (!text) text = insertedText(prev, next) || (typeof ie.data === "string" ? ie.data : "");
    if (!text) return;
    report(inputType, text);
  };

  const node: HTMLElement = el; // one listener type for both kinds of field
  node.addEventListener("keydown", onKeyDown, true);
  node.addEventListener("beforeinput", onBeforeInput);
  node.addEventListener("input", onInput);
  // The safety net: a value that changed with no input event. A shrink (the caller cleared the field) is not an insertion.
  const poll = setInterval(() => {
    const v = el.value;
    if (v === last) return;
    const prev = last;
    last = v;
    const text = insertedText(prev, v);
    if (text) report("poll", text);
  }, POLL_MS);

  return {
    dispose() {
      clearInterval(poll);
      node.removeEventListener("keydown", onKeyDown, true);
      node.removeEventListener("beforeinput", onBeforeInput);
      node.removeEventListener("input", onInput);
    },
  };
}
