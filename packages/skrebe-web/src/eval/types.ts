/**
 * Shared types for the LLM eval harness.
 *
 * `GoldenPair` mirrors the entries in `e2e/llm-regression/golden-pairs.json`.
 * `PairResult` is the per-pair scoring output. `EvalSummary` is one full run.
 * `BaselineDiff` is the regression delta between two runs of the same model.
 */

export interface GoldenPair {
  id: string;
  description: string;
  sourceText: string;
  expectedKeywords: string[];
  acceptableKeywords?: string[];
  forbiddenPatterns?: string[];
}

export interface PairResult {
  id: string;
  description: string;
  sourceText: string;
  translation: string;
  keywordHits: { found: string[]; missing: string[] };
  acceptableHits: { matched: boolean; firstMatch: string | null };
  forbiddenHits: { found: string[] };
  /** ALUPEC compliance score on a 0-100 scale (rounded). */
  alupecScore: number;
  alupecViolations: number;
  pass: boolean;
  /** Total API calls made for this pair (1 unless --repeat=N). Optional for back-compat. */
  attempts?: number;
  /** Number of those attempts that scored as pass. Optional for back-compat. */
  passAttempts?: number;
  /** Distinct translations from non-representative attempts (when --repeat>1 produces drift). */
  alternateTranslations?: string[];
}

export interface EvalSummary {
  schemaVersion: "1";
  generatedAt: string;
  commit: string;
  branch: string;
  model: string;
  totalPairs: number;
  passCount: number;
  failCount: number;
  pairs: PairResult[];
}

export interface BaselineDiff {
  newlyPassing: string[];
  newlyFailing: string[];
  alupecRegressions: {
    id: string;
    before: number;
    after: number;
    delta: number;
  }[];
  hasRegressions: boolean;
}
