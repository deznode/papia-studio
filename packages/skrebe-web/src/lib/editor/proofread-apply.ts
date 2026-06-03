/**
 * Spec 050 T-17/T-24 — proofread proposal apply helper.
 *
 * Sibling to `applyCandidateInEditor` (linter fix path) but typed for the
 * `ProofreadProposal` shape: takes a CM6 view + the proposal + the
 * paragraph's `startOffset` (parsed from the colon-suffix in `paragraphId`)
 * and replaces the `before` span with `after`.
 *
 * Three layered stale checks (any one trips → `StaleProposalError`):
 *
 * 1. **Bounds** — `[startOffset, startOffset + before.length)` must fit
 *    inside the live document.
 * 2. **Slice equality** — the live slice must equal `proposal.before`.
 * 3. **Hash equality** (T-24, opt-in via `expectedParagraphHash`) — the
 *    caller pre-computes the live paragraph hash short-prefix and passes
 *    it; we compare against the prefix encoded in `proposal.paragraphId`.
 *    This defends against `before` accidentally matching after a *different*
 *    paragraph was rewritten under the hood — the slice check alone can't
 *    catch that. Sync intentionally: the async paragraphHash() lives at the
 *    caller (page.tsx accept handler / runAcceptAll) so this helper stays
 *    composable with non-async CM6 transactions.
 */

import type { EditorView } from "@codemirror/view";

import { PROOFREAD_ACCEPT_CARD_EVENT } from "./proofread-events";

import type { ProofreadProposal } from "@/lib/proofread/types";

export class StaleProposalError extends Error {
  constructor(
    public readonly paragraphId: string,
    public readonly reason:
      | "out-of-bounds"
      | "before-mismatch"
      | "hash-mismatch"
  ) {
    super(
      `Proofread proposal ${paragraphId} is stale (${reason}); document text no longer matches the request.`
    );
    this.name = "StaleProposalError";
  }
}

export interface ApplyProposalOptions {
  /**
   * Live paragraph hash (full SHA-1 hex or 8-char short prefix). When set,
   * `applyProposalInEditor` compares the prefix against the one encoded in
   * `proposal.paragraphId` (`<8-char-prefix>:<startOffset>`) and throws
   * `StaleProposalError(id, "hash-mismatch")` if they differ. Undefined
   * keeps the W3 behavior — the slice + bounds checks are the full guard.
   *
   * The hash is supplied by the caller (not recomputed here) so this helper
   * stays sync and composable. The page-level accept handler computes it
   * via `paragraphHash(segmentParagraphs(currentDoc)[i].text)`; `runAcceptAll`
   * does the same inside the per-card `applyOne` closure.
   */
  expectedParagraphHash?: string;
}

/**
 * Parse the `<8-char-prefix>` from a paragraphId (`prefix:offset`). Returns
 * the empty string for malformed IDs; the caller treats empty-prefix as
 * "no hash check expected" rather than a forced mismatch.
 */
export function parseHashPrefix(paragraphId: string): string {
  const colon = paragraphId.lastIndexOf(":");
  if (colon === -1) return "";
  return paragraphId.slice(0, colon);
}

/**
 * Apply a proofread proposal as a single CM6 transaction. Throws
 * `StaleProposalError` if the document text at the proposal's offset no
 * longer matches; the rail's iteration loop translates the throw to a
 * `markOutdated` dispatch + a toast count bump.
 */
export function applyProposalInEditor(
  view: EditorView,
  proposal: ProofreadProposal,
  startOffset: number,
  options: ApplyProposalOptions = {}
): void {
  const docLength = view.state.doc.length;
  const end = startOffset + proposal.before.length;

  if (startOffset < 0 || end > docLength) {
    throw new StaleProposalError(proposal.paragraphId, "out-of-bounds");
  }

  const currentSlice = view.state.doc.sliceString(startOffset, end);
  if (currentSlice !== proposal.before) {
    throw new StaleProposalError(proposal.paragraphId, "before-mismatch");
  }

  if (options.expectedParagraphHash !== undefined) {
    const expectedPrefix = parseHashPrefix(proposal.paragraphId);
    // Compare 8-char prefixes only — caller may pass the full SHA-1 hex.
    const livePrefix = options.expectedParagraphHash.slice(0, 8);
    if (expectedPrefix && livePrefix && expectedPrefix !== livePrefix) {
      throw new StaleProposalError(proposal.paragraphId, "hash-mismatch");
    }
  }

  // PR #123 fix #4 — userEvent tag for stale-detector exemption.
  view.dispatch({
    changes: { from: startOffset, to: end, insert: proposal.after },
    userEvent: PROOFREAD_ACCEPT_CARD_EVENT,
  });
}

/**
 * Parse the `{hash-prefix}:{startOffset}` suffix from a paragraphId. Mirrors
 * `parseOffsetFromParagraphId` in `lib/proofread/types.ts`; duplicated here
 * to keep this module from importing the reducer state shape.
 */
export function parseStartOffset(paragraphId: string): number {
  const colon = paragraphId.lastIndexOf(":");
  if (colon === -1) return -1;
  const parsed = Number(paragraphId.slice(colon + 1));
  return Number.isFinite(parsed) ? parsed : -1;
}
