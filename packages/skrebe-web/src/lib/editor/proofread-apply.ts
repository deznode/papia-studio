/**
 * Spec 050 T-17 — proofread proposal apply helper.
 *
 * Sibling to `applyCandidateInEditor` (linter fix path) but typed for the
 * `ProofreadProposal` shape: takes a CM6 view + the proposal + the
 * paragraph's `startOffset` (parsed from the colon-suffix in `paragraphId`)
 * and replaces the `before` span with `after`.
 *
 * **W3 stale check:** verifies the document slice at `[startOffset,
 * startOffset + before.length)` matches `proposal.before` verbatim. Throws
 * `StaleProposalError` on mismatch — the rail's accept-all loop catches
 * this and dispatches `markOutdated` so the card never silently applies
 * with a stale offset (FR-004).
 *
 * **W4/T-24 enhancement (forthcoming):** adds a paragraph-hash recheck on
 * top of the slice-equality guard — `expectedParagraphHash` will defend
 * against `before` accidentally matching after a different paragraph was
 * edited into the same character range.
 */

import type { EditorView } from "@codemirror/view";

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
   * Optional paragraph hash to validate before applying. T-24 (W4) wires
   * this from the live paragraph segmenter so the apply rejects writes
   * that would land in a paragraph that's been rewritten under the hood.
   * Undefined in W3 — the `before`-slice check alone is the safety net.
   */
  expectedParagraphHash?: string;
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
  _options: ApplyProposalOptions = {}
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

  // T-24 (W4) will recompute the paragraph hash here against
  // `_options.expectedParagraphHash` before dispatching. Today the
  // slice-equality check above is the full guard.

  view.dispatch({
    changes: { from: startOffset, to: end, insert: proposal.after },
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
