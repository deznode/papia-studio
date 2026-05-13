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
}

/** Dialect variant for rule filtering */
export type DialectPreference = 'sotavento' | 'barlavento' | 'general';

/**
 * Whether the rule expects the full document text or a per-region slice.
 *
 * `region` rules (default) run once per lintable region — the caller strips
 * code fences, frontmatter, inline code, etc. before invocation.
 *
 * `document` rules need to see the entire document at once (e.g. comparing
 * counts of variants across regions), so the caller runs them once over the
 * raw document text. The rule is responsible for ignoring its own excluded
 * spans (frontmatter, fences, etc.) — typically via an internal skip mask.
 */
export type RuleScope = 'document' | 'region';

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
  /**
   * Run on the whole document (`document`) or on each pre-stripped region
   * (`region`). Defaults to `region` when omitted.
   */
  scope?: RuleScope;
}

export interface RuleResult {
  rule: ALUPECRule;
  matches: RuleMatch[];
}
