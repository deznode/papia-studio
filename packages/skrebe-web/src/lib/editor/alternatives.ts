import { type Extension, type EditorState } from "@codemirror/state";
import { keymap, EditorView, ViewPlugin } from "@codemirror/view";
import {
  UNICODE_WORD_CHAR,
  getAlternatives,
  type WordAlternative,
} from "@papia/text-core";

export interface CaretWord {
  from: number;
  to: number;
  word: string;
}

/**
 * Find the Unicode word under the caret. Returns null when the selection is
 * non-empty or the caret is not on a word character. Boundaries use
 * `UNICODE_WORD_CHAR` so accented Kriolu letters and digraphs count as word
 * characters (ASCII `\b` would split "saúdi" at the accent).
 */
export function caretWordSpan(state: EditorState): CaretWord | null {
  const range = state.selection.main;
  if (!range.empty) return null;

  const pos = range.head;
  const line = state.doc.lineAt(pos);
  const text = line.text;
  let start = pos - line.from;
  let end = start;

  const isWordChar = (ch: string | undefined): boolean =>
    ch !== undefined && UNICODE_WORD_CHAR.test(ch);

  // Expand left, then right, over word characters.
  while (start > 0 && isWordChar(text[start - 1])) start--;
  while (end < text.length && isWordChar(text[end])) end++;

  if (start === end) return null; // caret not on a word

  return {
    from: line.from + start,
    to: line.from + end,
    word: text.slice(start, end),
  };
}

/** True when the word's first character is an upper-case letter. */
export function hasLeadingCapital(word: string): boolean {
  const first = word.charAt(0); // "" when the word is empty
  return (
    first !== "" &&
    first === first.toUpperCase() &&
    first !== first.toLowerCase()
  );
}

/** Upper-case the first character, leaving the rest untouched. */
export function capitalizeLead(word: string): string {
  return word.length ? word.charAt(0).toUpperCase() + word.slice(1) : word;
}

/**
 * Replace [from, to) with `replacement`, preserving a leading capital from the
 * original span, in one undoable transaction, with the caret at the end.
 */
export function insertAlternative(
  view: EditorView,
  from: number,
  to: number,
  replacement: string
): void {
  const original = view.state.sliceDoc(from, to);
  const insert =
    hasLeadingCapital(original) && replacement.length > 0
      ? capitalizeLead(replacement)
      : replacement;

  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + insert.length },
    userEvent: "input.replace",
  });
  // Return DOM focus to the editor: the popover took focus on open, so once it
  // closes the user can keep typing where the inserted word now sits.
  view.focus();
}

export interface AlternativesRequest {
  word: string;
  from: number;
  to: number;
  alternatives: WordAlternative[];
  coords: { top: number; left: number } | null;
  view: EditorView;
}

/**
 * Mutable seam between the CM6 command and React. The `useAlternativesPopover`
 * hook overwrites `open`/`close` on mount (mirrors `suggestionBridge`); until
 * then they are inert no-ops.
 */
export const alternativesBridge: {
  open: (req: AlternativesRequest) => void;
  close: () => void;
} = {
  open: () => {},
  close: () => {},
};

/**
 * Resolve the caret word's family and open the popover. Returns false (so the
 * `Mod-.` chord falls through to defaults) only when the caret is not on a
 * word — a known word with no alternatives still opens an empty-state popover.
 */
export function runAlternatives(view: EditorView): boolean {
  const span = caretWordSpan(view.state);
  if (!span) return false;

  const { alternatives } = getAlternatives(span.word);
  const rect = view.coordsAtPos(span.from);
  const coords = rect ? { top: rect.bottom, left: rect.left } : null;

  alternativesBridge.open({
    word: span.word,
    from: span.from,
    to: span.to,
    alternatives,
    coords,
    view,
  });
  return true;
}

// `Mod-.` at default precedence — below the lint "Quick Fix" keymap (Prec.high),
// which returns false when there is no fix at the caret, so this handler then
// takes over.
const alternativesKeymap = keymap.of([{ key: "Mod-.", run: runAlternatives }]);

// Dismiss a stale popover when the doc or selection changes out from under it.
const closeOnEdit = EditorView.updateListener.of((update) => {
  if (update.docChanged || update.selectionSet) alternativesBridge.close();
});

// Dismiss when the editor scrolls — the anchor coords would otherwise drift
// (handoff: "close on blur / outside click / editor scroll").
const closeOnScroll = EditorView.domEventHandlers({
  scroll() {
    alternativesBridge.close();
  },
});

// Clear the React-side popover when the target view is torn down and rebuilt
// (sourceView / lineNumbers / monolingual toggles, editor unmount). Mirrors the
// proofread overlay's `popoverAnchorPub.destroy()`. Without this, a
// reconstruction not preceded by an outside mousedown would leave the popover
// anchored (fixed coords) to a destroyed view, and inserting an alternative
// would dispatch into the dead view — silently dropping the edit.
const closeOnDestroy = ViewPlugin.define(() => ({
  destroy() {
    alternativesBridge.close();
  },
}));

export function alternativesExtension(): Extension {
  return [alternativesKeymap, closeOnEdit, closeOnScroll, closeOnDestroy];
}
