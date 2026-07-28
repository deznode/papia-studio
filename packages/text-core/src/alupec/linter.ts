/**
 * ALUPECLinter - ALUPEC orthography linter
 *
 * Validates Kriolu text against ALUPEC rules and produces annotations.
 *
 * Phase 1b adds word-list-aware filtering for digraph rules to
 * reduce false positives.
 */

import { nanoid } from "nanoid";
import type {
  ALUPECRule,
  RuleResult,
  RuleMatch,
  DialectPreference,
  RuleScope,
} from "./types.js";
import type { Annotation } from "../annotations.js";
import {
  WORDLIST_DIGRAPH_RULES,
  validateDigraphMatch,
} from "./rules/digraphs.js";
import { AND_COPULA_RULE, AND_NP_NUDGE_RULE } from "./rules/function-words.js";
import { buildSkipMask } from "./skip-mask.js";
import { getFullWord } from "./word-utils.js";
import type { UserWordEntry } from "./wordlist-merged.js";
import type { GlossaryEntry } from "../glossary.js";
import { GlossaryCheck } from "../qc/glossary.js";

/** IDs of rules that require word list validation */
const WORDLIST_RULE_IDS = new Set(WORDLIST_DIGRAPH_RULES.map((r) => r.id));

/**
 * Preserve the case pattern of the source word when replacing with target.
 * Handles ALL CAPS, Title Case, and lowercase patterns.
 * Single uppercase letters are treated as Title Case, not ALL CAPS.
 */
function preserveCase(source: string, target: string): string {
  // Empty source or target means there is no case pattern to preserve.
  // Return target unchanged rather than dereferencing index 0.
  if (source.length === 0 || target.length === 0) return target;

  // Only treat as ALL CAPS if at least 2 uppercase letters
  const uppercaseCount = (source.match(/[A-Z]/g) || []).length;
  const isAllCaps = uppercaseCount >= 2 && source === source.toUpperCase();
  if (isAllCaps) return target.toUpperCase();

  const sourceFirst = source[0]!;
  const isTitleCase = sourceFirst === sourceFirst.toUpperCase();
  if (isTitleCase) return target[0]!.toUpperCase() + target.slice(1);

  return target;
}

/**
 * Compute the expected correction for a matched word based on rule ID.
 * Uses position-aware, rule-specific logic instead of generic regex replacement.
 * Returns undefined if no autofix is available for the rule.
 */
function computeExpected(
  ruleId: string,
  matchedWord: string
): string | undefined {
  switch (ruleId) {
    // Forbidden chars - character-level replacement
    case "ALUPEC_CHAR_CEDILLA":
      return matchedWord.replace(/ç/gi, "s");
    case "ALUPEC_CHAR_TILDE_O":
      return matchedWord.replace(/õ/gi, "on");
    case "ALUPEC_CHAR_TILDE_N":
      return matchedWord.replace(/ñ/gi, "nh");

    // ALUPEC_CALQUE_MAS is deliberately absent — see the defuse note below.
    //
    // `mas` is a PT/Kr false friend: Portuguese `mas` = "but", but Kriolu
    // `mas` = "more" (from PT `mais`) and Kriolu `ma` = "but". MAS_RULE is a
    // bare `\bmas\b` pattern with no context check, so it cannot tell the two
    // apart and fires on every `mas` — including correct comparatives, which
    // are the common case ("mas grandi" = bigger, "mas kafé" = more coffee).
    //
    // Returning an `expected` here would make that autofixable, and applyFix()
    // would silently rewrite "N krê mas kafé" (I want more coffee) into
    // "N krê ma kafé" (I want but coffee) — a meaning change disguised as a
    // one-character typo fix. Withholding `expected` keeps the warning (writers
    // who did mean "but" are still told) while disarming the rewrite.
    //
    // Defuse-first per spec 042: strip `expected` now, fix the rule logic
    // separately. A real fix needs clause-boundary context (`ma` joins clauses;
    // `mas` modifies an adjective/quantity, often with `ki`) — reuse
    // CLAUSE_BOUNDARY_PATTERN from the NPI concord work (spec 053) rather than
    // ad-hoc punctuation checks.

    // Calques - whole word replacement with case preservation
    case "ALUPEC_CALQUE_PORQUE":
      return preserveCase(matchedWord, "pamodi");
    case "ALUPEC_CALQUE_NAO":
      return preserveCase(matchedWord, "ka");

    // Function words - exact replacement
    case "ALUPEC_FUNC_PRA":
      return "pa";
    case "ALUPEC_FUNC_N_APOSTROPHE":
      return "na";
    case "ALUPEC_FUNC_K_APOSTROPHE":
      return "ku";
    case "ALUPEC_FUNC_D_APOSTROPHE":
      return "di";

    default:
      return undefined;
  }
}

export class ALUPECLinter {
  private rules: ALUPECRule[] = [];

  register(rule: ALUPECRule): this {
    this.rules.push(rule);
    return this;
  }

  registerAll(rules: ALUPECRule[]): this {
    this.rules.push(...rules);
    return this;
  }

  getRules(): readonly ALUPECRule[] {
    return this.rules;
  }

  clear(): void {
    this.rules = [];
  }

  lint(
    text: string,
    options?: {
      dialect?: DialectPreference;
      userWords?: UserWordEntry[];
      /**
       * Project glossary entries. When provided together with `source`, the
       * linter folds `GlossaryCheck` annotations into its return value.
       * `glossary` without `source` is a no-op for the glossary path (target-only
       * documents per spec 029 cannot evaluate must/should/avoid policies).
       */
      glossary?: GlossaryEntry[];
      /** Source-side text. Required for the glossary fold to run. */
      source?: string;
      /**
       * Run only rules with this scope. Rules without an explicit `scope`
       * default to `'region'`. Omit to run every rule regardless of scope.
       */
      scope?: RuleScope;
    }
  ): Annotation[] {
    const dialect = options?.dialect;
    const scopeFilter = options?.scope;
    const annotations: Annotation[] = [];

    // Compute the shared skip mask once per document. Pattern-based rules
    // have their matches filtered through it inside `runRule`; document-scope
    // rules receive it via `RuleContext.skipMask` for inline use.
    const skipMask = buildSkipMask(text);

    // Build user word set for O(1) lookup - user words suppress violations
    const userWordSet = new Set<string>();
    if (options?.userWords) {
      for (const entry of options.userWords) {
        userWordSet.add(entry.word.toLowerCase());
      }
    }

    for (const rule of this.rules) {
      // Skip rules that don't match the selected dialect
      if (
        dialect &&
        dialect !== "general" &&
        rule.dialect &&
        rule.dialect !== dialect
      ) {
        continue;
      }

      // Skip rules outside the requested scope. Rules without an explicit
      // scope default to 'region' — the historical behavior.
      if (scopeFilter && (rule.scope ?? "region") !== scopeFilter) {
        continue;
      }

      const result = this.runRule(rule, text, dialect, skipMask);
      for (const match of result.matches) {
        // Skip if the full word containing the match is in user's dictionary.
        // Some rules (e.g., DIGRAPH_TX) only match a fragment like "ch", but users
        // add full words like "chachado". Expand to word boundaries before checking.
        const fullWord = getFullWord(text, match.start, match.end);
        if (userWordSet.has(fullWord.toLowerCase())) {
          continue;
        }

        annotations.push({
          id: nanoid(),
          type: "alupec",
          severity: match.severity ?? rule.severity,
          range: {
            side: "target",
            start: match.start,
            end: match.end,
          },
          message: rule.message,
          rule_id: rule.id,
          data: {
            ...(match.data ?? {}),
            found: match.found,
            // Full word containing the matched span (computed above). Rules match
            // narrow fragments (e.g. "qu" in "Joaquim"); UI "Add to dictionary"
            // saves this whole word, not the fragment.
            word: fullWord,
            expected: match.expected,
          },
          createdAt: new Date().toISOString(),
        });
      }
    }

    // Fold GlossaryCheck annotations when both glossary and source are provided.
    // Target-only documents (spec 029) deliberately skip this path: GlossaryCheck
    // requires source/target pairs to evaluate must/should/avoid policies.
    if (
      options?.glossary &&
      options.glossary.length > 0 &&
      options.source !== undefined
    ) {
      const glossaryCheck = new GlossaryCheck();
      const glossaryAnnotations = glossaryCheck.run({
        source: options.source,
        target: text,
        glossary: options.glossary,
      });

      // De-duplicate by (start, end, type, severity). When ALUPEC and glossary
      // fire on the same span with the same type+severity, keep the first.
      const seen = new Set<string>();
      for (const existing of annotations) {
        seen.add(
          `${existing.range.start}:${existing.range.end}:${existing.type}:${existing.severity}`
        );
      }
      for (const ann of glossaryAnnotations) {
        const key = `${ann.range.start}:${ann.range.end}:${ann.type}:${ann.severity}`;
        if (seen.has(key)) continue;
        seen.add(key);
        annotations.push(ann);
      }

      // FR-006 (spec 056 / ADR-0028): a `prefer` glossary entry on a token is an
      // explicit user decision that outranks the frequency-driven ALUPEC consistency
      // rules (AND_CONSISTENCY / AND_NP_NUDGE — spec-046 RULE_OWNED_TOKENS principle).
      // Suppress any ALUPEC annotation whose span is covered by a GLOSSARY_PREFER_*
      // annotation. The generic dedup above cannot catch this — prefer is type
      // "glossary" while the consistency finding is type "alupec".
      const preferSpans = annotations.filter((a) =>
        a.rule_id?.startsWith("GLOSSARY_PREFER_")
      );
      if (preferSpans.length > 0) {
        return annotations.filter(
          (a) =>
            a.type !== "alupec" ||
            !preferSpans.some(
              (p) =>
                a.range.start >= p.range.start && a.range.end <= p.range.end
            )
        );
      }
    }

    return annotations;
  }

  applyFix(text: string, annotation: Annotation): string {
    if (!annotation.data?.expected) {
      return text;
    }

    const currentText = text.slice(
      annotation.range.start,
      annotation.range.end
    );
    if (currentText !== annotation.data.found) {
      return text;
    }

    const before = text.slice(0, annotation.range.start);
    const after = text.slice(annotation.range.end);
    // FR-004: every autofix inherits source-text capitalization preservation
    // here at the chokepoint, so no per-rule emission needs to remember.
    return before + preserveCase(currentText, annotation.data.expected) + after;
  }

  private runRule(
    rule: ALUPECRule,
    text: string,
    dialect: DialectPreference | undefined,
    skipMask: Uint8Array
  ): RuleResult {
    if (rule.validate) {
      return { rule, matches: rule.validate(text, { dialect, skipMask }) };
    }

    if (!rule.pattern) {
      return { rule, matches: [] };
    }

    const matches: RuleMatch[] = [];
    const requiresWordList = WORDLIST_RULE_IDS.has(rule.id);

    // `matchAll` requires the `g` flag and is stateless (no shared lastIndex),
    // so the module-level regex on each rule can be reused safely without
    // cloning per lint.
    for (const match of text.matchAll(rule.pattern)) {
      if (match.index === undefined) continue;
      const matchedWord = match[0];

      // Drop matches whose start lies inside a masked region (fenced code,
      // inline code, HTML/JSX tag, JSX expression, frontmatter). This is the
      // single chokepoint that gives the entire DIGRAPH family fence-awareness.
      if (skipMask[match.index]) continue;

      if (requiresWordList) {
        const correctedForm = validateDigraphMatch(matchedWord, rule.id);
        if (correctedForm) {
          matches.push({
            start: match.index,
            end: match.index + matchedWord.length,
            found: matchedWord,
            expected: correctedForm,
          });
        }
      } else {
        matches.push({
          start: match.index,
          end: match.index + matchedWord.length,
          found: matchedWord,
          expected: computeExpected(rule.id, matchedWord),
        });
      }
    }

    return { rule, matches };
  }
}

/**
 * Toggles for opt-in lint behavior. Grouped into a single object so each new
 * flag (e.g. `strictDigraphs`, `strictCalques`) lands in one type and one
 * resolver instead of threading another scalar through every call site.
 */
export interface LintPolicy {
  /**
   * Register the spec-strict "and" conjunction rules: `AND_COPULA_RULE`
   * (warning when `e` is used as "and") + `AND_NP_NUDGE_RULE` (info-level
   * suggestion to use `ku` for noun-phrase coordination). Default: false.
   */
  strictSpec: boolean;
}

export const DEFAULT_LINT_POLICY: LintPolicy = Object.freeze({
  strictSpec: false,
});

export interface CreateLinterOptions {
  policy?: LintPolicy;
}

export function createLinter(options?: CreateLinterOptions): ALUPECLinter {
  const policy = options?.policy ?? DEFAULT_LINT_POLICY;
  const linter = new ALUPECLinter();
  if (policy.strictSpec) {
    linter.register(AND_COPULA_RULE);
    linter.register(AND_NP_NUDGE_RULE);
  }
  return linter;
}
