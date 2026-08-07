/**
 * Word-extraction helpers shared by the linter pipeline and individual rules.
 */

import { UNICODE_WORD_CHAR } from "./regex-utils.js";

/** Half-open `[start, end)` offsets into the text the range was resolved against. */
export interface WordRange {
  start: number;
  end: number;
}

/**
 * Expand match boundaries to full word boundaries and return the offsets.
 *
 * Uses the Unicode word-char class (not ASCII `\w`) so a Kriolu word is not
 * split at its diacritics (e.g. `nhambú`, `ságu`) — and, load-bearing for the
 * editor's decorations, so expansion crosses the offending character itself:
 * the `ç` in `koraçon` is `\p{L}`, so an ASCII class would stop at `kora`.
 *
 * Callers that only want the text should use `getFullWord`.
 */
export function getFullWordRange(
  text: string,
  start: number,
  end: number
): WordRange {
  let wordStart = start;
  let wordEnd = end;
  while (wordStart > 0 && UNICODE_WORD_CHAR.test(text[wordStart - 1]!))
    wordStart--;
  while (wordEnd < text.length && UNICODE_WORD_CHAR.test(text[wordEnd]!))
    wordEnd++;
  return { start: wordStart, end: wordEnd };
}

/**
 * Expand match boundaries to full word boundaries. Used to check user
 * dictionary / proper-noun allowlists against full words, not regex fragments.
 */
export function getFullWord(text: string, start: number, end: number): string {
  const range = getFullWordRange(text, start, end);
  return text.slice(range.start, range.end);
}
