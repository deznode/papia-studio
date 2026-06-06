/**
 * Proofread wire types — package-local copy (spec 051, T-08).
 *
 * NFR-1 INVARIANT: the proofread inline overlay + stale detector are reachable
 * from the root (`.`) entry graph (via `editor/extensions.ts`). The canonical
 * `ProofreadProposal` / `ProofreadCategory` are Zod-derived in `@papia/llm-core`
 * (`proofreadProposalSchema`), but importing them here — even type-only — would
 * tie the `.` graph to llm-core. So the editor package re-declares the wire
 * shape structurally instead. It is byte-compatible with llm-core's inferred
 * type; the AI adapters (`/ai` subpath) remain the only seam that touches the
 * llm-core runtime/schema.
 *
 * Only the slice the moved CM6 code needs lives here. The full reducer state /
 * action surface (`ProofreadState`, `ProofreadAction`, error envelope) stays in
 * the host until `useProofread` is injected in W3 (T-15).
 */

/** Categories the proofreader may tag a proposal with (FR-005 / llm-core). */
export type ProofreadCategory =
  | "orthography"
  | "glossary"
  | "style"
  | "register";

/**
 * A single proofread proposal. `before` is the verbatim paragraph text from
 * the request; `after` is the proposed replacement. Structurally identical to
 * `@papia/llm-core`'s `z.infer<typeof proofreadProposalSchema>`.
 */
export interface ProofreadProposal {
  paragraphId: string;
  before: string;
  after: string;
  /** One-sentence explanation, capped at 200 chars on the wire. */
  rationale: string;
  /** At least one category (api-contract.md "at least one"). */
  categories: ProofreadCategory[];
  /** ALUPEC rule IDs / glossary entry IDs touched; may be empty. */
  ruleIds: string[];
}

// ───────────────────────────────────────────────────────────────────────────
// Reducer surface (spec 051, T-15)
//
// Relocated from skrebe-web's `lib/proofread/types.ts` so the package's
// `useProofread` hook (also moved in T-15) resolves entirely inside the
// package. The ONLY change vs. the host source is that `ProofreadProposal`
// now refers to the package-local wire shape above (host imported it from
// `@/lib/prompts` → `@papia/llm-core`). Keeping it local preserves the NFR-1
// invariant: this file is reachable from the root (`.`) entry and must stay
// llm-core-free.
// ───────────────────────────────────────────────────────────────────────────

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

/**
 * Reducer state. `applied` / `ignored` / `outdated` are sets of paragraph IDs
 * (data-models.md § 4 verbatim). `getProposalStatus(state, id)` derives the
 * view-state union from set membership; the redundancy is intentional — the
 * sets make counting cheap and the view derivation easy to test.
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
   * Paragraph whose inline overlay is currently mounted on the CM6 view, or
   * `null` if no inline overlay is active. Observational — single-active
   * enforcement happens on the CM6 side (`proposalField`).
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

/** Reducer actions. Mirrors data-models.md § 4. */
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
  | { type: "ACCEPT_HUNK"; id: ParagraphId; hunkIndex: number }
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
 * numeric offset. Returns `Number.MAX_SAFE_INTEGER` for malformed IDs so they
 * sort to the end instead of corrupting the run.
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

/** Bulk-accept eligibility report — used by `_acceptAllStateOnly`. */
export interface ProofreadAcceptAllResult {
  acceptedIds: ParagraphId[];
  skippedOutdated: number;
  skippedIgnored: number;
  skippedApplied: number;
}
