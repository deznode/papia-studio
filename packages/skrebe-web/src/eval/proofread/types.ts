/**
 * Shared types for the proofread eval harness (spec 050 W6).
 *
 * Mirrors `packages/skrebe-web/src/eval/types.ts` (translate eval) but is
 * shaped for the proofread surface: one paragraph per pair, per-category
 * precision rather than keyword hits, ALUPEC delta rather than absolute
 * compliance threshold.
 */

import type { ProofreadCategory } from "@papia/llm-core";

/**
 * Per-pair glossary policy entry the harness sends to `/api/proofread`. Same
 * shape as the route's request schema `glossary[]` field.
 */
export interface ProofreadEvalGlossaryEntry {
  source: string;
  targets: string[];
  policy: "must" | "should" | "avoid";
  context?: string;
}

/**
 * A single Kriolu paragraph + scoring rubric. `paragraph` is the input the
 * proofreader reviews; `acceptableRevisions` are exact-match candidates for
 * a valid proposal; `forbiddenPatterns` are substrings that MUST NOT appear
 * in any returned proposal's `after`.
 *
 * `register` and `skipStyle` are passed through to the request body so the
 * pair can exercise the per-run knobs (FR-005). `glossary` is optional and
 * drives glossary-policy pairs.
 */
export interface ProofreadPair {
  id: string;
  description: string;
  paragraph: string;
  categories: ProofreadCategory[];
  acceptableRevisions: string[];
  forbiddenPatterns: string[];
  glossary?: ProofreadEvalGlossaryEntry[];
  register: "neutral" | "formal" | "informal";
  skipStyle: boolean;
}

/**
 * Subset of `ProofreadProposal` (from llm-core schema) the harness scores
 * against. Keeps the harness loosely-coupled — we don't need `rationale` or
 * `ruleIds[]` for scoring; the snapshot still records the full proposal.
 */
export interface ProofreadProposalSummary {
  paragraphId: string;
  before: string;
  after: string;
  categories: ProofreadCategory[];
  rationale: string;
  ruleIds: string[];
}

/**
 * Which scoring gate a pair tripped. Reported per pair so a failure is
 * nameable: `alupec-regression` (the proofreader made the text worse) and
 * `precision` (it was right but tagged the fix oddly) are very different
 * events that previously shared one anonymous ✗.
 */
export type ProofreadFailedGate =
  "precision" | "coverage" | "forbidden" | "alupec-regression";

/**
 * Aggregated scoring outcome for one pair. `pass` is the FR-008 verdict:
 * precision ≥ 0.75 on every category the model CLAIMED, at least one proposal
 * reaching an acceptable revision (`coverage`), no forbidden hits, and ALUPEC
 * delta ≥ 0. `failedGates` names which of those tripped.
 */
export interface ProofreadPairResult {
  id: string;
  description: string;
  paragraph: string;
  proposals: ProofreadProposalSummary[];
  /**
   * Only categories the model claimed appear here. An absent category means
   * "no proposal claimed it" — not "scored zero".
   */
  perCategoryPrecision: Partial<Record<ProofreadCategory, number>>;
  forbiddenHits: string[];
  alupecBefore: number;
  alupecAfter: number;
  alupecDelta: number;
  /** Empty when the pair passed. */
  failedGates: ProofreadFailedGate[];
  pass: boolean;
  /** Total API calls made for this pair (1 unless --repeat=N). Optional. */
  attempts?: number;
  /** Number of those attempts that scored as pass. Optional. */
  passAttempts?: number;
}

/**
 * One full proofread eval run. Same `schemaVersion` discipline as the
 * translate eval so future schema bumps can be detected by readers.
 */
export interface ProofreadEvalSummary {
  schemaVersion: "1";
  generatedAt: string;
  commit: string;
  branch: string;
  model: string;
  totalPairs: number;
  passCount: number;
  failCount: number;
  pairs: ProofreadPairResult[];
}

/**
 * Regression delta between two runs of the same model. `alupecRegressions`
 * lists pairs whose ALUPEC delta worsened by ≥ 5 points (mirrors translate
 * eval), and `precisionRegressions` lists pairs whose per-category precision
 * fell below 0.75 for any declared category that was above before.
 */
export interface ProofreadBaselineDiff {
  newlyPassing: string[];
  newlyFailing: string[];
  alupecRegressions: {
    id: string;
    before: number;
    after: number;
    delta: number;
  }[];
  precisionRegressions: {
    id: string;
    category: ProofreadCategory;
    before: number;
    after: number;
  }[];
  hasRegressions: boolean;
}
