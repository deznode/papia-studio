/**
 * Spec 059 (S12 Step 3, FR-002) - reduce a char-level proofread hunk to a
 * word-boundary-snapped token-swap candidate.
 *
 * buildHunks (lib/editor/proofread-overlay.ts) diffs before/after paragraph
 * text at the character level via fast-diff, so a hunk's [beforeStart,
 * beforeEnd) span can start/end mid-word. This snaps that span outward to
 * whole tokenizeWords word boundaries before treating it as a candidate
 * spelling-variant pair, and excludes spans covering more than 2 words
 * (structural rephrasing, not a lexical swap).
 */
import { normalizeTMKey, tokenizeWords } from "@papia/text-core";

import type { ProofreadHunk } from "@/lib/editor/proofread-overlay";

const MAX_SWAP_TOKENS = 2;

/** Separator unlikely to collide with normalized text - joins key parts. */
const KEY_SEP = "␟"; // Unicode "SYMBOL FOR UNIT SEPARATOR" - never typed by users

export interface TokenSwapCandidate {
  /**
   * Stable dedup key for aggregation. normBefore/normAfter can each be up to
   * MAX_SWAP_TOKENS words, so joining with a plain space would let two
   * distinct (before, after) pairs collide on the same key string.
   */
  key: string;
  normBefore: string;
  normAfter: string;
}

/**
 * paragraphText must be the pre-edit ("before") paragraph text the hunk's
 * offsets are relative to. Returns null when the hunk isn't a candidate
 * lexical swap: pure inserts/deletes, spans with no overlapping word token,
 * spans covering more than MAX_SWAP_TOKENS words on either side, or a pair
 * that normalizes to no real change (whitespace/case-only).
 */
export function toTokenSwap(
  hunk: ProofreadHunk,
  paragraphText: string
): TokenSwapCandidate | null {
  const { beforeStart, beforeEnd, insText } = hunk;

  // Pure insert or pure delete - not a substitution, no "disfavored form" to key on.
  if (beforeStart === beforeEnd || insText.length === 0) return null;

  const tokens = tokenizeWords(paragraphText);
  const overlapping = tokens.filter(
    (t) => t.type === "word" && t.start < beforeEnd && t.end > beforeStart
  );
  if (overlapping.length === 0) return null;
  if (overlapping.length > MAX_SWAP_TOKENS) return null;

  const snappedStart = overlapping[0]!.start;
  const snappedEnd = overlapping[overlapping.length - 1]!.end;

  const rawBefore = paragraphText.slice(snappedStart, snappedEnd);
  const rawAfter =
    paragraphText.slice(snappedStart, beforeStart) +
    insText +
    paragraphText.slice(beforeEnd, snappedEnd);

  // Guard the after-side too: an insertion that merges/splits words could
  // still balloon past the token cap even though the before side didn't.
  const afterTokenCount = tokenizeWords(rawAfter).filter(
    (t) => t.type === "word"
  ).length;
  if (afterTokenCount > MAX_SWAP_TOKENS) return null;

  const normBefore = normalizeTMKey(rawBefore);
  const normAfter = normalizeTMKey(rawAfter);

  // No real change after normalization (whitespace/case-only), or degenerate.
  if (!normBefore || !normAfter || normBefore === normAfter) return null;

  return {
    key: `${normBefore}${KEY_SEP}${normAfter}`,
    normBefore,
    normAfter,
  };
}
