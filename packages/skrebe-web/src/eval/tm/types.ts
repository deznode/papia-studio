/**
 * Types for the Translation Memory eval harness (TM Phase 0).
 *
 * Unlike the translate / proofread evals, the TM eval is **pure and offline** —
 * `tmLookup` is a deterministic function over `(normalizedQuery, entries)` and
 * matches the query against each entry's *English source* (`sourceNormalized`),
 * never the Kriolu target. So the corpus is English source text + controlled
 * perturbations; no live LLM, no dev server, and no authoritative Kriolu needed.
 */

/** One source/target pair seeded into the TM corpus for a case. */
export interface TMCorpusItem {
  id: string;
  /** English source text (the only thing the matcher compares against). */
  source: string;
  /** Inert Kriolu payload — never asserted by the eval. Optional. */
  target?: string;
}

/** A single-unit lookup probe against the corpus. */
export interface TMQueryCase {
  id: string;
  /**
   * The kind of perturbation, for per-kind reporting:
   * `exact` | `typo` | `reorder` | `synonym` | `inflection` | `padding` | `distractor`
   */
  kind: string;
  /** The raw query text (normalized internally, mirroring `translateWithTM`). */
  query: string;
  /** Corpus id this query should resolve to, or `null` if it should NOT match. */
  expect: string | null;
}

/** A multi-sentence case for the paragraph-vs-sentence segmentation comparison. */
export interface TMSegmentationCase {
  id: string;
  /** Multi-sentence paragraph seeded into TM. */
  entrySource: string;
  /** Multi-sentence paragraph used as the query (shares some sentences). */
  querySource: string;
}

/** Top-level shape of `cases.json`. */
export interface TMEvalCases {
  corpus: TMCorpusItem[];
  queries: TMQueryCase[];
  segmentation: TMSegmentationCase[];
}

/** How a single query resolved, classified against its expectation. */
export type QueryOutcomeKind =
  | "true-positive" // expected a match, got the right one
  | "true-negative" // expected no match, got none
  | "false-positive" // expected no match, but matched something
  | "false-negative" // expected a match, got none
  | "wrong-match"; // expected a match, but matched the WRONG entry

export interface TMQueryOutcome {
  id: string;
  kind: string;
  expect: string | null;
  topId: string | null;
  topScore: number;
  topBand: string | null;
  outcome: QueryOutcomeKind;
  /** True when the outcome agrees with the expectation (TP or TN). */
  correct: boolean;
}

/** Aggregate metrics for one threshold over the query set. */
export interface TMThresholdMetrics {
  threshold: number;
  total: number;
  positives: number; // queries that expect a match
  negatives: number; // distractors (expect null)
  truePositives: number;
  trueNegatives: number;
  falsePositives: number;
  falseNegatives: number;
  wrongMatches: number;
  /** tp / positives — of the queries that should match, how many did (correctly). */
  recall: number;
  /** tp / (tp + fp + wrongMatch) — of all returned matches, how many were right. */
  precision: number;
  /** Band → count, over correctly-matched (true-positive) queries. */
  bandHistogram: Record<string, number>;
}

/** Paragraph-level vs sentence-level reuse comparison (the Tokenizer-ROI number). */
export interface TMSegmentationComparison {
  threshold: number;
  totalSentences: number;
  /** Sentences reusable when matching whole paragraphs (all-or-nothing per case). */
  paragraphReusedSentences: number;
  /** Sentences reusable when matching sentence-by-sentence. */
  sentenceReusedSentences: number;
  /** paragraphReusedSentences / totalSentences. */
  paragraphReuseRate: number;
  /** sentenceReusedSentences / totalSentences. */
  sentenceReuseRate: number;
}
