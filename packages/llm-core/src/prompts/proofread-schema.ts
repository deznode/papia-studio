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
   * One-sentence explanation, capped at 200 chars (api-contract.md). The cap
   * is applied by the route's `filterProposals` (truncation) rather than
   * enforced here, for the same reason as `categories` below: rejecting at
   * this boundary discards the whole response, and a verbose rationale is a
   * payload concern, not a correctness one. The popover (W4) still truncates
   * defensively.
   */
  rationale: z.string(),
  /**
   * At least one category is required (api-contract.md "at least one") — but
   * that rule is enforced in the route's `filterProposals`, which drops
   * empty-category proposals, NOT here.
   *
   * This schema is the wire boundary for `generateObject`, where the only
   * failure mode is rejecting the *entire* response. A model that expresses
   * "this paragraph is already clean" as a no-op proposal (`before === after`,
   * `categories: []`) instead of the documented empty `proposals` array would
   * take every good proposal down with it and return HTTP 500. Parse the shape
   * here; enforce the business rule one layer down, where it can drop a single
   * proposal instead of the batch.
   */
  categories: z.array(proofreadCategorySchema),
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
