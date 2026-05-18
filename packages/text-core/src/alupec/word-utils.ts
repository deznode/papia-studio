/**
 * Word-extraction helpers shared by the linter pipeline and individual rules.
 */

/**
 * Extract the full word containing a match position.
 *
 * Expands from match boundaries to ASCII word boundaries (`\w` characters).
 * Used to check user dictionary or proper-noun allowlists against full words,
 * not partial regex matches.
 *
 * NOTE: This intentionally uses ASCII `\w` to preserve historical behavior;
 * Unicode-aware token extraction is a separate concern (tracked for later).
 */
export function getFullWord(text: string, start: number, end: number): string {
  let wordStart = start;
  let wordEnd = end;
  while (wordStart > 0 && /\w/.test(text[wordStart - 1]!)) wordStart--;
  while (wordEnd < text.length && /\w/.test(text[wordEnd]!)) wordEnd++;
  return text.slice(wordStart, wordEnd);
}
