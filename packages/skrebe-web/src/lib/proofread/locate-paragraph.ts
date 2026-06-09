/**
 * Spec 050 follow-up — locate the live paragraph behind a `paragraphId`.
 *
 * `paragraphId` encodes `<8-char-hash-prefix>:<startOffset>`. The hash prefix
 * is a structural identifier; the offset is only a snapshot at proposal-issue
 * time. When a user accepts proposal A whose `after.length !== before.length`,
 * every later proposal's stored `startOffset` shifts by the delta. The fast
 * `parseStartOffset` path in `proofread-apply.ts` then reads the wrong slice
 * and `applyProposalInEditor` throws `StaleProposalError("before-mismatch")`.
 *
 * `findLiveParagraphByHashPrefix` re-segments the live document and returns
 * the paragraph whose `paragraphHash` short-prefix matches the one encoded in
 * the id — giving the caller the *current* offset. Callers should pass that
 * `startOffset` plus the full live `hash` to `applyProposalInEditor` (the
 * latter satisfies the `expectedParagraphHash` invariant without an extra
 * hash call at the apply site).
 */

import { paragraphHash, segmentParagraphs } from "@papia/text-core";

import { parseHashPrefix } from "@/lib/editor/proofread-apply";

export interface LiveParagraphMatch {
  /** Current byte offset of the paragraph in the live document. */
  startOffset: number;
  /** Full SHA-1 hex digest of the live paragraph slice. */
  hash: string;
  /** Live paragraph text (post-segmenter, pre-edit). */
  text: string;
}

/**
 * Locate the live paragraph whose hash short-prefix matches the one encoded
 * in `paragraphId`. Returns null when no live paragraph hashes to that
 * prefix — paragraph was rewritten, deleted, or merged with a neighbor; the
 * caller flips the card outdated.
 *
 * Fast path: if the offset encoded in `paragraphId` still points at a
 * paragraph whose hash prefix matches, return that one without scanning the
 * rest. Worst case (after one accept shifted everything) is O(N) hashes.
 */
export async function findLiveParagraphByHashPrefix(
  liveText: string,
  paragraphId: string
): Promise<LiveParagraphMatch | null> {
  const expectedPrefix = parseHashPrefix(paragraphId);
  if (!expectedPrefix) return null;

  const paragraphs = segmentParagraphs(liveText);
  if (paragraphs.length === 0) return null;

  const hintOffset = parseStartOffsetHint(paragraphId);
  const hintIndex =
    hintOffset >= 0
      ? paragraphs.findIndex((p) => p.startOffset === hintOffset)
      : -1;

  if (hintIndex >= 0) {
    const candidate = paragraphs[hintIndex]!;
    const hash = await paragraphHash(candidate.text);
    if (hash.slice(0, 8) === expectedPrefix) {
      return {
        startOffset: candidate.startOffset,
        hash,
        text: candidate.text,
      };
    }
  }

  for (let i = 0; i < paragraphs.length; i++) {
    if (i === hintIndex) continue;
    const candidate = paragraphs[i]!;
    const hash = await paragraphHash(candidate.text);
    if (hash.slice(0, 8) === expectedPrefix) {
      return {
        startOffset: candidate.startOffset,
        hash,
        text: candidate.text,
      };
    }
  }

  return null;
}

function parseStartOffsetHint(paragraphId: string): number {
  const colon = paragraphId.lastIndexOf(":");
  if (colon === -1) return -1;
  const parsed = Number(paragraphId.slice(colon + 1));
  return Number.isFinite(parsed) ? parsed : -1;
}
