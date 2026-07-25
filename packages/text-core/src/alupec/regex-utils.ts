/**
 * Unicode-aware word-boundary helpers for ALUPEC rule regexes.
 *
 * JavaScript's `\b` only recognizes `[A-Za-z0-9_]` as word characters, so
 * `\bsa\b` matches the `sa` inside `saúdi` (the position between `a` and `ú`
 * qualifies as a boundary). These helpers emit `\p{L}\p{N}\p{M}_` lookarounds
 * that give true Unicode word-boundary semantics — provided the resulting
 * RegExp is built with the `u` flag.
 *
 * `\p{M}` covers combining marks so decomposed/NFD input (e.g. `sádi`,
 * the NFD form of `sádi`) does not reintroduce the false-positive class this
 * abstraction exists to eliminate.
 *
 * Three call shapes:
 *
 *   unicodeWord("ka")              → wraps both sides; full-word match
 *   UNICODE_WORD_BEFORE + "ch..."  → leading boundary only (prefix match)
 *   "...rd" + UNICODE_WORD_AFTER   → trailing boundary only (suffix match)
 *
 * The `u` flag is always required:
 *   new RegExp(unicodeWord("ka"), "giu")
 */

/**
 * The Unicode word-character class: letters, numbers, combining marks
 * (diacritics), and underscore. The single source of truth for what counts as
 * a word character across ALUPEC rules — the lookarounds and the standalone
 * test regex below are all built from it.
 */
const WORD_CHAR_CLASS = "\\p{L}\\p{N}\\p{M}_";

/** Lookbehind asserting the position is NOT preceded by a Unicode word char. */
export const UNICODE_WORD_BEFORE = `(?<![${WORD_CHAR_CLASS}])`;

/** Lookahead asserting the position is NOT followed by a Unicode word char. */
export const UNICODE_WORD_AFTER = `(?![${WORD_CHAR_CLASS}])`;

/**
 * Matches a single Unicode word character. Use for boundary-expansion loops
 * (e.g. `getFullWord`) where ASCII `\w` would wrongly split a Kriolu word at
 * its diacritics. Stateless (no `g`/`y` flag) — safe to share via `.test()`.
 */
export const UNICODE_WORD_CHAR = new RegExp(`[${WORD_CHAR_CLASS}]`, "u");

/**
 * Wrap an escaped regex source fragment in Unicode-aware word boundaries on
 * both sides. Equivalent to `\b<source>\b` but Unicode-aware (requires `u`).
 */
export function unicodeWord(escapedSource: string): string {
  return `${UNICODE_WORD_BEFORE}${escapedSource}${UNICODE_WORD_AFTER}`;
}

/**
 * Escape regex metacharacters so a literal string can be embedded in a pattern.
 * Pair with `unicodeWord` to match a literal token on Unicode word boundaries.
 */
export function escapeRegExp(source: string): string {
  return source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
