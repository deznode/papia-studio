/**
 * ALUPEC Rule types and interfaces
 *
 * Defines the contract for ALUPEC orthography rules that validate
 * Kriolu text against standard orthographic conventions.
 */

import type { Severity } from '../annotations';

/**
 * Categories of ALUPEC rules
 */
export type RuleCategory =
  | 'forbidden-char' // Disallowed characters (ç, ã, õ)
  | 'digraph' // Digraph consistency (dj, nh, lh, tx)
  | 'calque' // Portuguese/English calques
  | 'function-word' // Function word variants (e/i, pa/pra, etc.)
  | 'tma' // Tense-mood-aspect markers
  | 'negation'; // Negation patterns

/**
 * Result from checking a single rule match
 */
export interface RuleMatch {
  /** Start character offset */
  start: number;

  /** End character offset */
  end: number;

  /** The matched text */
  found: string;

  /** Suggested replacement (if autofix available) */
  expected?: string;
}

/**
 * An ALUPEC orthography rule
 */
export interface ALUPECRule {
  /** Unique rule identifier (e.g., "ALUPEC_DIGRAPH_DJ") */
  id: string;

  /** Human-readable rule name */
  name: string;

  /** Rule category for grouping */
  category: RuleCategory;

  /** Severity of violations */
  severity: Severity;

  /** Explanation shown in tooltip */
  message: string;

  /**
   * Pattern to match (executed against target text).
   * Optional for document-level rules that use validate instead.
   */
  pattern?: RegExp;

  /**
   * Custom validation function for document-level rules.
   * When present, takes precedence over pattern matching.
   */
  validate?: (text: string) => RuleMatch[];

  /**
   * Optional autofix definition
   * When present, enables one-click fix in the UI
   */
  autofix?: {
    /** Pattern to search (can differ from detection pattern) */
    search: RegExp;
    /** Replacement string (supports $1, $2, etc.) */
    replace: string;
  };
}

/**
 * Result from running a rule against text
 */
export interface RuleResult {
  /** The rule that produced this result */
  rule: ALUPECRule;

  /** All matches found */
  matches: RuleMatch[];
}
