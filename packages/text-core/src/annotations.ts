/**
 * Annotation types for document markup
 *
 * Annotations represent quality issues identified in the document.
 * They are ephemeral - regenerated on document load, not persisted.
 */

/**
 * Severity levels for quality annotations
 */
export type Severity = "error" | "warning" | "info";

/**
 * Types of quality checks that produce annotations
 */
export type AnnotationType =
  | "alupec" // ALUPEC orthography violation
  | "glossary" // Glossary policy violation
  | "preservation" // Missing preserved content
  | "comment" // User comment (existing)
  | "correction" // Suggested correction (existing)
  | "highlight" // Manual highlight (existing)
  | "link"; // External link (existing)

/**
 * Extended annotation data for autofix support
 */
export interface AnnotationData {
  /** Comment text */
  comment?: string;

  /** Suggested correction */
  suggestion?: string;

  /** Link URL */
  href?: string;

  /** The expected/correct value (for autofix) */
  expected?: string;

  /** The found/incorrect value (the narrow span the rule matched) */
  found?: string;

  /** The full word containing the matched span (for "Add to dictionary") */
  word?: string;

  /** Alternative suggestions (beyond primary autofix) */
  candidates?: string[];

  /** Additional metadata */
  [key: string]: unknown;
}

/**
 * The word to offer for "Add to dictionary": the full word containing the
 * matched span (`word`), falling back to the matched fragment (`found`) for
 * annotations created before `word` existed. Returns `undefined` when neither
 * is present.
 */
export function dictionaryWord(
  data: AnnotationData | undefined
): string | undefined {
  return data?.word ?? data?.found;
}

/**
 * Range specification for annotation position
 */
export interface AnnotationRange {
  /** Which text pane the annotation applies to */
  side: "source" | "target";

  /** Start character offset (0-indexed) */
  start: number;

  /** End character offset (exclusive) */
  end: number;
}

/**
 * A quality issue identified in the document
 *
 * Annotations are ephemeral - regenerated on document load, not persisted.
 * They represent linting results, not user-created content.
 */
export interface Annotation {
  /** Unique identifier (nanoid) */
  id: string;

  /** Category of the annotation */
  type: AnnotationType;

  /** Severity level for visual styling and filtering */
  severity: Severity;

  /** Position in the document */
  range: AnnotationRange;

  /** Human-readable explanation */
  message: string;

  /** Rule identifier for tracing (e.g., "ALUPEC_DIGRAPH_DJ") */
  rule_id: string;

  /** Additional data for autofix and display */
  data?: AnnotationData;

  /** ISO 8601 timestamp when annotation was created */
  createdAt: string;
}

/**
 * Source provenance for a suggestion candidate
 */
export type SuggestionSource = "alupec" | "glossary" | "ai" | "tm";

/**
 * A suggestion candidate for an annotation fix
 */
export interface SuggestionCandidate {
  /** The suggested replacement text */
  text: string;

  /** Where this suggestion came from */
  source: SuggestionSource;

  /** Optional confidence score (0-1) */
  confidence?: number;
}
