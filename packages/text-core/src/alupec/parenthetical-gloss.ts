/**
 * Parenthetical-gloss detection (FR-007).
 *
 * Recognizes the `<kriolu-word> (<english-translation-gloss>)` pattern so
 * digraph rules like `CH_TO_TX_RULE` skip rewriting English jargon that
 * appears inside parenthetical glosses (e.g. `enkadea (chain)`).
 *
 * Field retrospective driving this:
 * `docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md`
 * § Verification (0.1.4 fix-mode) — Regression class D.
 */

import { getFullWord } from "./word-utils.js";

/**
 * Generic English technical jargon that frequently appears inside
 * parenthetical translation glosses next to Kriolu equivalents.
 *
 * Seed list — expansion is a follow-up task. Entries are lowercase;
 * lookup is case-insensitive.
 */
export const PARENTHETICAL_JARGON: ReadonlySet<string> = new Set([
  "chain",
  "cache",
  "change",
  "channel",
  "chunk",
  "chart",
  "check",
]);

const WHITESPACE_RE = /\s/;
const WORD_CHAR_RE = /[\p{L}\p{N}\p{M}_]/u;
const LOWERCASE_LETTER_RE = /\p{Ll}/u;
const TRAILING_PUNCT_RE = /[.,;!?]+$/;

/**
 * Return true when the token at `[matchStart, matchEnd]` looks like an
 * English jargon translation gloss sitting inside `( … )` immediately
 * following a Kriolu-looking word.
 *
 * Heuristic (all must hold):
 * 1. The matched token (expanded to the full word) is in PARENTHETICAL_JARGON.
 * 2. The match is fully enclosed by a single `( … )` pair (no nested parens).
 * 3. The parenthetical contains only this token (modulo trailing punctuation).
 * 4. The first non-whitespace character outside the parens to the left is
 *    a Unicode lowercase letter — proxy for "this is a Kriolu word being
 *    glossed in English, not a standalone brand mention".
 */
export function isParentheticalGloss(
  text: string,
  matchStart: number,
  matchEnd: number
): boolean {
  const tokenAtMatch = getFullWord(text, matchStart, matchEnd);
  if (!PARENTHETICAL_JARGON.has(tokenAtMatch.toLowerCase())) return false;

  // Walk back to find the enclosing `(`. Reject if we hit `)`, end of
  // string, or another `(` first that doesn't close before our match.
  let parenStart = -1;
  for (let i = matchStart - 1; i >= 0; i--) {
    const c = text[i]!;
    if (c === "(") {
      parenStart = i;
      break;
    }
    if (c === ")") return false; // unbalanced
    // Allow only the token's own surrounding whitespace before the `(`.
    if (!WHITESPACE_RE.test(c) && !WORD_CHAR_RE.test(c)) return false;
  }
  if (parenStart < 0) return false;

  // Walk forward to find the matching `)`. Reject on nested `(` or
  // unbalanced content.
  let parenEnd = -1;
  for (let i = matchEnd; i < text.length; i++) {
    const c = text[i]!;
    if (c === ")") {
      parenEnd = i;
      break;
    }
    if (c === "(") return false; // nested paren
  }
  if (parenEnd < 0) return false;

  // The full parenthetical interior must consist of only the matched
  // token (modulo trailing punctuation and whitespace).
  const interior = text.slice(parenStart + 1, parenEnd).trim();
  // Strip trailing ASCII punctuation (e.g. `(chain.)` → `chain`).
  const interiorStripped = interior.replace(TRAILING_PUNCT_RE, "").trim();
  if (interiorStripped !== tokenAtMatch) return false;

  // Walk back past `(` and any whitespace, then walk back over the word
  // characters of the preceding token to find its first character. That
  // first character must be a Unicode lowercase letter (Kriolu-like) —
  // a brand-name capitalized start would fall through to `false`.
  let i = parenStart - 1;
  while (i >= 0 && WHITESPACE_RE.test(text[i]!)) i--;
  if (i < 0) return false;
  const wordEnd = i;
  while (i >= 0 && WORD_CHAR_RE.test(text[i]!)) i--;
  if (i === wordEnd) return false; // no word characters at all
  const firstChar = text[i + 1]!;
  return LOWERCASE_LETTER_RE.test(firstChar);
}
