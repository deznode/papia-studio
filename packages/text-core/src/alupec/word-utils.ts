/**
 * Word-extraction helpers shared by the linter pipeline and individual rules.
 */

/**
 * Expand match boundaries to ASCII word boundaries (`\w`). Used to check user
 * dictionary / proper-noun allowlists against full words, not regex fragments.
 */
export function getFullWord(text: string, start: number, end: number): string {
  let wordStart = start;
  let wordEnd = end;
  while (wordStart > 0 && /\w/.test(text[wordStart - 1]!)) wordStart--;
  while (wordEnd < text.length && /\w/.test(text[wordEnd]!)) wordEnd++;
  return text.slice(wordStart, wordEnd);
}
