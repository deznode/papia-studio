/**
 * Quality Check types and interfaces
 *
 * Defines the contract for quality checks that validate text
 * and produce annotations.
 */

import type { Annotation } from '../annotations.js';
import type { GlossaryEntry } from '../glossary.js';

/**
 * Context provided to quality checks
 */
export interface CheckContext {
  /** Source text (typically English) */
  source: string;

  /** Target text (Kriolu) being validated */
  target: string;

  /** Optional glossary for terminology enforcement */
  glossary?: GlossaryEntry[];
}

/**
 * A quality check that validates text and produces annotations
 */
export interface Check {
  /** Unique identifier for this check */
  id: string;

  /** Human-readable name */
  name: string;

  /** Run the check and return any issues found */
  run(context: CheckContext): Annotation[];
}

/**
 * Result summary from running multiple checks
 */
export interface CheckSummary {
  /** Total annotations produced */
  total: number;

  /** Count by severity */
  errors: number;
  warnings: number;
  info: number;

  /** All annotations sorted by position */
  annotations: Annotation[];
}
