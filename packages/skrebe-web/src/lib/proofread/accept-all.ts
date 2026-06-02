/**
 * Spec 050 T-17 — accept-all flow.
 *
 * Orchestrates the [Accept all] button on `ProposalRail`. Iterates pending
 * proposals in document order, applies each via the caller-supplied
 * `applyOne` callback (which wraps `applyProposalInEditor`), and translates
 * results into `useProofread` state transitions:
 *
 * - apply resolves → `acceptCard(id)` → card → applied
 * - apply throws `StaleProposalError` → `markOutdated(id)` → card → outdated,
 *   counted as a "skipped during run" so the toast surfaces the right total.
 * - apply throws any other error → `markOutdated(id)` defensively, counted
 *   under `failed`. The UI keeps the rest of the run going.
 *
 * Pre-existing outdated / ignored / applied cards are NOT touched (FR-004:
 * outdated cards are skipped, never silently applied).
 *
 * Returns counts the rail can fold into the toast: `Skipped {N} outdated
 * cards — re-run to refresh.` when `skippedOutdated + skippedDuringRun > 0`.
 */

import type { ParagraphId, ProofreadProposal } from "@/lib/proofread/types";
import { StaleProposalError } from "@/lib/editor/proofread-apply";

export interface AcceptAllRunResult {
  accepted: number;
  skippedOutdated: number;
  skippedDuringRun: number;
  failed: number;
}

export interface AcceptAllRunInput {
  /** Pending proposals in document order. */
  proposals: ProofreadProposal[];
  /** Set of paragraphIds already outdated before the run. */
  outdated: Set<ParagraphId>;
  /**
   * Apply one proposal. Resolves on success; rejects with
   * `StaleProposalError` on hash/before mismatch.
   */
  applyOne(proposal: ProofreadProposal): Promise<void>;
  /** Mark a card applied (state-only). */
  acceptCard(id: ParagraphId): void;
  /** Flip a card to outdated (state-only). */
  markOutdated(id: ParagraphId): void;
}

export async function runAcceptAll(
  input: AcceptAllRunInput
): Promise<AcceptAllRunResult> {
  const { proposals, outdated, applyOne, acceptCard, markOutdated } = input;

  let accepted = 0;
  let skippedOutdated = 0;
  let skippedDuringRun = 0;
  let failed = 0;

  for (const proposal of proposals) {
    if (outdated.has(proposal.paragraphId)) {
      // Already outdated before we started — count it but don't try to apply.
      skippedOutdated += 1;
      continue;
    }
    try {
      await applyOne(proposal);
      acceptCard(proposal.paragraphId);
      accepted += 1;
    } catch (err) {
      if (err instanceof StaleProposalError) {
        markOutdated(proposal.paragraphId);
        skippedDuringRun += 1;
      } else {
        // Any other failure (e.g., CM6 transaction rejected) — flip outdated
        // to keep the user from re-clicking; bubble nothing further so the
        // loop continues.
        markOutdated(proposal.paragraphId);
        failed += 1;
      }
    }
  }

  return { accepted, skippedOutdated, skippedDuringRun, failed };
}

/** Helper for toast formatting; centralized so T-15 and T-17 agree on copy. */
export function formatAcceptAllToast(
  result: AcceptAllRunResult
): { kind: "success" | "warning"; message: string } | null {
  const totalSkipped =
    result.skippedOutdated + result.skippedDuringRun + result.failed;
  if (totalSkipped === 0) {
    if (result.accepted === 0) return null;
    return {
      kind: "success",
      message: `Accepted ${result.accepted} proposal${result.accepted === 1 ? "" : "s"}.`,
    };
  }
  return {
    kind: "warning",
    message: `Skipped ${totalSkipped} outdated card${totalSkipped === 1 ? "" : "s"} — re-run to refresh.`,
  };
}
