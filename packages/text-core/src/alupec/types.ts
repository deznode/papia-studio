import type { Severity } from '../annotations.js';

export type RuleCategory =
  | 'forbidden-char' // Disallowed characters (ç, ã, õ)
  | 'digraph' // Digraph consistency (dj, nh, lh, tx)
  | 'calque' // Portuguese/English calques
  | 'function-word' // Function word variants (e/i, pa/pra, etc.)
  | 'tma' // Tense-mood-aspect markers
  | 'negation' // Negation patterns
  | 'phonology'; // Impossible phoneme combinations

export interface RuleMatch {
  start: number;
  end: number;
  found: string;
  expected?: string;
  /**
   * Optional per-match message. When set, the linter uses this in place of
   * the rule's static `message`. Used by document-level rules that need to
   * vary the message per occurrence (e.g. AND_SPEC_RULE distinguishing
   * copula-as-"and" from NP-coordination nudges).
   */
  message?: string;
}

/** Dialect variant for rule filtering */
export type DialectPreference = 'sotavento' | 'barlavento' | 'general';

export interface ALUPECRule {
  id: string;
  name: string;
  category: RuleCategory;
  severity: Severity;
  message: string;
  /** Optional for document-level rules that use validate instead. */
  pattern?: RegExp;
  /** Document-level validation. Takes precedence over pattern matching. */
  validate?: (text: string, dialect?: DialectPreference) => RuleMatch[];
  /** Dialect this rule applies to. Omitted means all dialects. */
  dialect?: DialectPreference;
}

export interface RuleResult {
  rule: ALUPECRule;
  matches: RuleMatch[];
}
