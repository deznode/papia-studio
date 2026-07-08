/**
 * A translation memory entry — a source-target pair from an approved segment.
 */
export interface TMEntry {
  /** Unique identifier (nanoid) */
  id: string;
  /** Original source text (English) */
  sourceText: string;
  /** Original target text (Kriolu) */
  targetText: string;
  /** Normalized source for dedup and lookup */
  sourceNormalized: string;
  /** Confidence score 0.0-1.0 (1.0 = human-approved) */
  confidence: number;
  /** Whether this entry came from an approved segment */
  approved: boolean;
  /** Origin document ID */
  bundleId: string;
  /** Origin segment ID (for unapproval lookup) */
  segmentId?: string;
  /**
   * 0-based index of this sentence within its source paragraph, when the entry
   * is sentence-grained (G2). Absent ⇒ a whole-paragraph entry (legacy shape).
   * Provenance/debug only — not an index or dedup key.
   */
  sentenceIndex?: number;
  /** ISO 8601 creation timestamp */
  createdAt: string;
  /** ISO 8601 last update timestamp */
  updatedAt: string;
  /** Source language code */
  sourceLanguage: string;
  /** Target language code */
  targetLanguage: string;
}
