/**
 * Word-extraction helpers shared by the linter pipeline and individual rules.
 */

import { UNICODE_WORD_CHAR } from "./regex-utils.js";

/**
 * Expand match boundaries to full word boundaries. Used to check user
 * dictionary / proper-noun allowlists against full words, not regex fragments.
 * Uses the Unicode word-char class (not ASCII `\w`) so a Kriolu word is not
 * split at its diacritics (e.g. `nhambú`, `ságu`).
 */
export function getFullWord(text: string, start: number, end: number): string {
  let wordStart = start;
  let wordEnd = end;
  while (wordStart > 0 && UNICODE_WORD_CHAR.test(text[wordStart - 1]!))
    wordStart--;
  while (wordEnd < text.length && UNICODE_WORD_CHAR.test(text[wordEnd]!))
    wordEnd++;
  return text.slice(wordStart, wordEnd);
}
