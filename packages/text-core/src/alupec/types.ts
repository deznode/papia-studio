import type { Severity } from "../annotations.js";

export type RuleCategory =
  | "forbidden-char" // Disallowed characters (ç, ã, õ)
  | "digraph" // Digraph consistency (dj, nh, lh, tx)
  | "orthography" // Spelling elimination (bare c/q → k/s)
  | "calque" // Portuguese/English calques
  | "function-word" // Function word variants (e/i, pa/pra, etc.)
  | "tma" // Tense-mood-aspect markers
  | "negation" // Negation patterns
  | "phonology"; // Impossible phoneme combinations

/**
 * Per-match data conventions used by rules in this package. The map is
 * intentionally open (`Record<string, unknown>`) so individual rules can attach
 * extra context without coupling the type surface. Documented keys:
 *
 * - `related_positions`: `Array<{ start: number; end: number }>` — additional
 *   byte offsets the rule wants to surface alongside the emitted match
 *   (FR-009: `ALUPEC_FUNC_AND_CONSISTENCY` attaches its trailing minority
 *   occurrences here).
 * - `emphatic_uppercase`: `boolean` — FR-008 hint flag set by
 *   `ALUPEC_NEGATION_NPI` when the matched token is fully uppercase ≥ 2 chars.
 * - `count_summary`: `Record<string, number>` — variant occurrence counts for
 *   consistency rules (FR-009 surfaces `{ i, e, y }` counts here so reporters
 *   compose user-visible messages).
 *
 * Rules adding new keys should document them in the rule's TSDoc block.
 */
export interface RuleMatch {
  start: number;
  end: number;
  found: string;
  expected?: string;
  /**
   * Per-match severity override. When set, the linter pipeline uses this
   * value instead of the rule-level `severity` for the emitted annotation.
   */
  severity?: Severity;
  /**
   * Free-form per-match data. Keys follow the conventions documented on this
   * interface. The linter pipeline merges these into the annotation's `data`
   * field alongside `{ found, expected }`.
   */
  data?: Record<string, unknown>;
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
