import type { Severity } from '../annotations';

export type RuleCategory =
  | 'forbidden-char' // Disallowed characters (ç, ã, õ)
  | 'digraph' // Digraph consistency (dj, nh, lh, tx)
  | 'calque' // Portuguese/English calques
  | 'function-word' // Function word variants (e/i, pa/pra, etc.)
  | 'tma' // Tense-mood-aspect markers
  | 'negation'; // Negation patterns

export interface RuleMatch {
  start: number;
  end: number;
  found: string;
  expected?: string;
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
  autofix?: {
    search: RegExp;
    replace: string;
  };
  /** Dialect this rule applies to. Omitted means all dialects. */
  dialect?: DialectPreference;
}

export interface RuleResult {
  rule: ALUPECRule;
  matches: RuleMatch[];
}
