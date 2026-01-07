/**
 * Annotation types for document markup
 *
 * TODO: Fill in from external spec
 */

export interface Annotation {
  /** Unique annotation identifier */
  id: string;

  /** Annotation type (e.g., "comment", "correction", "highlight") */
  type: AnnotationType;

  /** Character offset where annotation starts */
  start: number;

  /** Character offset where annotation ends */
  end: number;

  /** Annotation payload (type-specific) */
  data?: AnnotationData;

  /** Creation timestamp (ISO 8601) */
  createdAt: string;
}

export type AnnotationType = 'comment' | 'correction' | 'highlight' | 'link' | string;

export interface AnnotationData {
  /** Comment text */
  comment?: string;

  /** Suggested correction */
  suggestion?: string;

  /** Link URL */
  href?: string;

  /** Additional metadata */
  [key: string]: unknown;
}
