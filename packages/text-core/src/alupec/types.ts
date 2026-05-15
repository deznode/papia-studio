import type { Severity } from "../annotations.js";

export type RuleCategory =
  | "forbidden-char" // Disallowed characters (ç, ã, õ)
  | "digraph" // Digraph consistency (dj, nh, lh, tx)
  | "calque" // Portuguese/English calques
  | "function-word" // Function word variants (e/i, pa/pra, etc.)
  | "tma" // Tense-mood-aspect markers
  | "negation" // Negation patterns
  | "phonology"; // Impossible phoneme combinations

export interface RuleMatch {
  start: number;
  end: number;
  found: string;
  expected?: string;
}

/** Dialect variant for rule filtering */
export type DialectPreference = "sotavento" | "barlavento" | "general";

/**
 * Whether the rule expects the full document text or a per-region slice.
 *
 * `region` rules (default) are pattern-based and run against the full text;
 * the linter pipeline filters their matches through the shared skip mask
 * (see `skip-mask.ts`) so they don't fire inside fenced code, inline code,
 * HTML/JSX tags, JSX expressions, or YAML frontmatter.
 *
 * `document` rules need to see the entire document at once (e.g. comparing
 * counts of variants across regions) and read the skip mask directly from
 * `RuleContext.skipMask` inside their `validate` callback.
 */
export type RuleScope = "document" | "region";

/**
 * Shared context passed to every `validate` callback. Built once per `lint()`
 * call by the linter pipeline.
 */
export interface RuleContext {
  /** Dialect preference for the current lint pass. */
  dialect?: DialectPreference;
  /**
   * Character-indexed boolean overlay (length === text.length) where `1`
   * marks positions inside fenced code, inline code, HTML/JSX tags, JSX
   * expressions, or YAML frontmatter. See `skip-mask.ts`.
   */
  skipMask: Uint8Array;
}

export interface ALUPECRule {
  id: string;
  name: string;
  category: RuleCategory;
  severity: Severity;
  message: string;
  /** Optional for document-level rules that use validate instead. */
  pattern?: RegExp;
  /**
   * Document-level validation. Takes precedence over pattern matching.
   * Receives the full document text plus a context object with the shared
   * skip mask and dialect.
   */
  validate?: (text: string, ctx: RuleContext) => RuleMatch[];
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
