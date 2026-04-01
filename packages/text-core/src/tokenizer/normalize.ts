/**
 * Normalize text for consistent TM lookup and comparison.
 *
 * - Smart quotes → straight quotes
 * - Multi-space → single space (preserves \n)
 * - \r\n and \r → \n
 * - Trim whitespace per line (leading + trailing)
 * - NFC Unicode normalization
 *
 * Idempotent: normalizeText(normalizeText(x)) === normalizeText(x)
 */
export function normalizeText(input: string): string {
  if (!input) return '';

  let text = input;

  // 1. Normalize line endings: \r\n → \n, standalone \r → \n
  text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // 2. Smart quotes → straight quotes
  text = text.replace(/[\u201C\u201D]/g, '"');
  text = text.replace(/[\u2018\u2019]/g, "'");

  // 3. Collapse horizontal whitespace + trim each line
  text = text
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n');

  // 4. Trim leading/trailing whitespace from the whole string
  text = text.trim();

  // 5. NFC Unicode normalization (consistent diacritics)
  text = text.normalize('NFC');

  return text;
}

/**
 * Normalize text for TM key matching (case-insensitive).
 *
 * Chains normalizeText + toLowerCase for use in TM ingestion and lookup.
 * Keeps normalizeText case-preserving for tokenizer/linter use.
 */
export function normalizeTMKey(input: string): string {
  return normalizeText(input).toLowerCase();
}
