import { z } from "zod";

/**
 * Spec 050 (Kriolu proofread mode) response schema for `generateObject()`.
 *
 * Mirrors `arkhe/specs/050-proofread-mode/api-contract.md § Response body`
 * verbatim. The route layer in skrebe-web validates the LLM's structured
 * output against this schema, then runs server-side filtering (drop unknown
 * paragraph IDs, drop before-mismatches, drop style/register categories per
 * per-run flags) before returning to the client.
 *
 * First adopter of `generateObject()` in this codebase — the schema is the
 * contract.
 */

/** Categories the proofreader is allowed to tag a proposal with (FR-005). */
export const PROOFREAD_CATEGORIES = [
  "orthography",
  "glossary",
  "style",
  "register",
] as const;

export const proofreadCategorySchema = z.enum(PROOFREAD_CATEGORIES);

/**
 * A single proofread proposal. `before` is the verbatim paragraph text from
 * the request; `after` is the proposed replacement. The route's defense-in-
 * depth filter rejects proposals whose `before` does not match the request
 * paragraph's text, so the LLM can't fabricate revisions against text it
 * never saw.
 */
export const proofreadProposalSchema = z.object({
  paragraphId: z.string().min(1),
  before: z.string(),
  after: z.string(),
  /**
   * One-sentence explanation, capped at 200 chars (api-contract.md). The
   * popover (W4) truncates defensively, but enforcing here keeps the wire
   * payload small.
   */
  rationale: z.string().max(200),
  /** At least one category is required (api-contract.md "at least one"). */
  categories: z.array(proofreadCategorySchema).min(1),
  /**
   * ALUPEC rule IDs or glossary entry IDs touched by this proposal. May be
   * empty when the change is purely stylistic / register-driven.
   */
  ruleIds: z.array(z.string()),
});

export const proofreadResponseSchema = z.object({
  proposals: z.array(proofreadProposalSchema),
});

/** Inferred TS type for a single proposal — used by the client + filters. */
export type ProofreadProposal = z.infer<typeof proofreadProposalSchema>;

/** Inferred TS type for the full response body returned to the client. */
export type ProofreadResponse = z.infer<typeof proofreadResponseSchema>;

/** The four allowed proposal categories (FR-005). */
export type ProofreadCategory = z.infer<typeof proofreadCategorySchema>;
