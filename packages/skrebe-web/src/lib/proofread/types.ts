/**
 * Spec 050 client-side types for the proofread review surface.
 *
 * `ProofreadProposal` (the wire shape) lives in `@papia/llm-core`; this module
 * adds the ephemeral view-state the reducer needs ("pending" / "applied" /
 * "ignored" / "outdated") plus the cap / rate-limit / network / validation
 * error envelope the UI surfaces.
 *
 * Persistence: none. All state lives in the `useProofread` reducer.
 */

import type { ProofreadProposal } from "@/lib/prompts";

/** Stable paragraph identity returned by `paragraphId(hash, startOffset)`. */
export type ParagraphId = string;

/** Reducer phase machine (data-models.md § 4). */
export type ProofreadPhase = "idle" | "fetching" | "review" | "applying";

/** View-state stamped on each proposal in the reducer cache. */
export type ProofreadProposalStatus =
  | "pending"
  | "applied"
  | "ignored"
  | "outdated";

/** Error envelope surfaced by the service / route. */
export type ProofreadError =
  | { kind: "stale-range" }
  | { kind: "cap"; code: string; cap: number; received: number }
  | { kind: "rate-limit"; resetAt?: string }
  | { kind: "network"; message: string }
  | { kind: "validation"; details: string[] }
  | { kind: "model"; message: string; status?: number };

/** Re-exported wire shape so callers can `import type { ProofreadProposal }` from one place. */
export type { ProofreadProposal };

/**
 * Reducer state. `applied` / `ignored` / `outdated` are sets of paragraph IDs
 * (data-models.md § 4 verbatim). `getStatus(state, id)` derives the view-state
 * union from set membership; the redundancy is intentional — the sets make
 * counting cheap and the view derivation easy to test.
 */
export interface ProofreadState {
  phase: ProofreadPhase;
  proposals: Record<ParagraphId, ProofreadProposal>;
  applied: Set<ParagraphId>;
  ignored: Set<ParagraphId>;
  outdated: Set<ParagraphId>;
  activeId: ParagraphId | null;
  errors: Record<ParagraphId, ProofreadError>;
  /** Last run-level error (network / rate-limit / cap) — not tied to a paragraph. */
  globalError: ProofreadError | null;
  lastRunAt: string | null;
  /**
   * Paragraph whose **inline overlay** (T-19/T-25) is currently mounted on
   * the CM6 view, or `null` if no inline overlay is active. The rail's
   * stacked cards and the inline overlay are mutually exclusive surfaces
   * for the same paragraph: opening an inline overlay while the rail is
   * showing the same paragraph card flips visual emphasis to the inline
   * surface; closing the overlay returns focus to the rail card. The
   * single-active enforcement itself happens on the CM6 side
   * (`proposalField` replaces value on each `setProposalEffect`), so this
   * field is observational — the page subscribes to it to keep the CM6
   * state and React state in sync without conflicting.
   */
  activeOverlayParagraphId: ParagraphId | null;
}

/** Initial state factory. Tests + the hook share this so they can't drift. */
export function createInitialProofreadState(): ProofreadState {
  return {
    phase: "idle",
    proposals: {},
    applied: new Set(),
    ignored: new Set(),
    outdated: new Set(),
    activeId: null,
    errors: {},
    globalError: null,
    lastRunAt: null,
    activeOverlayParagraphId: null,
  };
}

/** Reducer actions. Mirrors data-models.md § 4 with three additions: */
export type ProofreadAction =
  | { type: "RUN_STARTED"; mode: "single-paragraph" | "whole-doc" }
  | {
      type: "RUN_SUCCEEDED";
      requestedIds: ParagraphId[];
      proposals: ProofreadProposal[];
      at: string;
    }
  | { type: "RUN_FAILED"; error: ProofreadError; scope: "global" }
  | {
      type: "RUN_FAILED";
      error: ProofreadError;
      scope: "paragraph";
      id: ParagraphId;
    }
  | { type: "ACCEPT_PROPOSAL"; id: ParagraphId }
  | { type: "IGNORE_PROPOSAL"; id: ParagraphId }
  | { type: "EDIT_AND_ACCEPT"; id: ParagraphId; after: string }
  /**
   * PR #123 fix #4 — true per-hunk accept. Mutates `proposal.before` to the
   * post-accept paragraph slice (apply hunk[k]) while keeping `proposal.after`
   * intact, so `buildHunks(new_before, after)` produces the surviving hunks
   * naturally. When the last surviving hunk is accepted, flips the paragraph
   * to `applied`.
   */
  | { type: "ACCEPT_HUNK"; id: ParagraphId; hunkIndex: number }
  /**
   * PR #123 fix #4 — per-hunk reject. Mutates `proposal.after` by applying
   * every hunk EXCEPT the rejected one to `proposal.before`, so the rejected
   * span disappears from the diff. When the last surviving hunk is rejected,
   * flips the paragraph to `ignored`.
   */
  | { type: "REJECT_HUNK"; id: ParagraphId; hunkIndex: number }
  | { type: "MARK_OUTDATED"; id: ParagraphId }
  | { type: "FOCUS_PROPOSAL"; id: ParagraphId | null }
  | { type: "APPLYING_STARTED" }
  | { type: "APPLYING_FINISHED" }
  | { type: "CLEAR_ALL" }
  | { type: "CLEAR_PARAGRAPH"; id: ParagraphId }
  | { type: "SET_OVERLAY"; id: ParagraphId | null };

/** Derive the view-state for a single paragraph ID. */
export function getProposalStatus(
  state: ProofreadState,
  id: ParagraphId
): ProofreadProposalStatus | null {
  if (state.outdated.has(id)) return "outdated";
  if (state.applied.has(id)) return "applied";
  if (state.ignored.has(id)) return "ignored";
  if (state.proposals[id]) return "pending";
  return null;
}

/**
 * Parse the `{hash-prefix}:{startOffset}` paragraphId scheme and return the
 * numeric offset. Used to sort proposals into document order without storing
 * a separate `order: ParagraphId[]` array. Returns `Number.MAX_SAFE_INTEGER`
 * for malformed IDs so they sort to the end instead of corrupting the run.
 */
export function parseOffsetFromParagraphId(id: ParagraphId): number {
  const colon = id.lastIndexOf(":");
  if (colon === -1) return Number.MAX_SAFE_INTEGER;
  const parsed = Number(id.slice(colon + 1));
  return Number.isFinite(parsed) ? parsed : Number.MAX_SAFE_INTEGER;
}

/** Return paragraph IDs with active proposals in document (offset) order. */
export function getProposalIdsInDocumentOrder(
  state: ProofreadState
): ParagraphId[] {
  return Object.keys(state.proposals).sort(
    (a, b) => parseOffsetFromParagraphId(a) - parseOffsetFromParagraphId(b)
  );
}

/** Bulk-accept eligibility report — used by `acceptAll`. */
export interface ProofreadAcceptAllResult {
  acceptedIds: ParagraphId[];
  skippedOutdated: number;
  skippedIgnored: number;
  skippedApplied: number;
}
