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
