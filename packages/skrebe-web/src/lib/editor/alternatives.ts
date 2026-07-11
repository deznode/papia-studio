import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { UNICODE_WORD_CHAR } from "@papia/text-core";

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

  const isWordChar = (ch: string): boolean => UNICODE_WORD_CHAR.test(ch);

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
  const leadingCapital =
    original.length > 0 &&
    original[0] === original[0].toUpperCase() &&
    original[0] !== original[0].toLowerCase();
  const insert =
    leadingCapital && replacement.length > 0
      ? replacement[0].toUpperCase() + replacement.slice(1)
      : replacement;

  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + insert.length },
    userEvent: "input.replace",
  });
}
