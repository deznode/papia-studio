/**
 * Document Bundle types for .papia.json format
 *
 * TODO: Fill in from external spec
 */

import type { Annotation } from './annotations';
import type { GlossaryEntry } from './glossary';

export interface DocumentBundle {
  /** Bundle format version */
  version: string;

  /** Bundle metadata */
  meta: BundleMeta;

  /** Document content */
  content: DocumentContent;

  /** Annotations attached to the document */
  annotations?: Annotation[];

  /** Glossary entries for this bundle */
  glossary?: GlossaryEntry[];
}

export interface BundleMeta {
  /** Unique bundle identifier */
  id: string;

  /** Human-readable title */
  title: string;

  /** Creation timestamp (ISO 8601) */
  createdAt: string;

  /** Last modification timestamp (ISO 8601) */
  updatedAt: string;

  /** Source of the content (e.g., "asr", "manual") */
  source?: string;

  /** Language code (e.g., "kea" for Kriolu) */
  language?: string;
}

export interface DocumentContent {
  /** Plain text content */
  text: string;

  /** Optional structured segments (for ASR output) */
  segments?: Segment[];
}

export interface Segment {
  /** Segment text */
  text: string;

  /** Start time in seconds (for audio-aligned content) */
  start?: number;

  /** End time in seconds */
  end?: number;

  /** Confidence score (0-1) */
  confidence?: number;
}

// Re-exported from annotations.ts and glossary.ts
export type { Annotation } from './annotations';
export type { GlossaryEntry } from './glossary';
