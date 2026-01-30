/**
 * ALUPECLinter - ALUPEC orthography linter
 *
 * Validates Kriolu text against ALUPEC rules and produces annotations.
 *
 * Phase 1b adds word-list-aware filtering for digraph rules to
 * reduce false positives.
 */

import { nanoid } from 'nanoid';
import type { ALUPECRule, RuleResult, RuleMatch } from './types';
import type { Annotation } from '../annotations';
import {
  WORDLIST_DIGRAPH_RULES,
  validateDigraphMatch,
} from './rules/digraphs';

/** IDs of rules that require word list validation */
const WORDLIST_RULE_IDS = new Set(WORDLIST_DIGRAPH_RULES.map((r) => r.id));

/**
 * ALUPEC orthography linter
 *
 * Validates Kriolu text against ALUPEC rules and produces annotations.
 */
export class ALUPECLinter {
  private rules: ALUPECRule[] = [];

  /**
   * Register a rule
   */
  register(rule: ALUPECRule): this {
    this.rules.push(rule);
    return this;
  }

  /**
   * Register multiple rules
   */
  registerAll(rules: ALUPECRule[]): this {
    this.rules.push(...rules);
    return this;
  }

  /**
   * Get all registered rules
   */
  getRules(): readonly ALUPECRule[] {
    return this.rules;
  }

  /**
   * Clear all registered rules
   */
  clear(): void {
    this.rules = [];
  }

  /**
   * Run all rules against text and return annotations
   */
  lint(text: string): Annotation[] {
    const annotations: Annotation[] = [];

    for (const rule of this.rules) {
      const result = this.runRule(rule, text);
      for (const match of result.matches) {
        annotations.push({
          id: nanoid(),
          type: 'alupec',
          severity: rule.severity,
          range: {
            side: 'target',
            start: match.start,
            end: match.end,
          },
          message: rule.message,
          rule_id: rule.id,
          data: {
            found: match.found,
            expected: match.expected,
          },
          createdAt: new Date().toISOString(),
        });
      }
    }

    return annotations;
  }

  /**
   * Apply autofix for a specific annotation
   *
   * Returns the modified text, or the original text if no fix is available.
   */
  applyFix(text: string, annotation: Annotation): string {
    // Must have expected value to apply fix
    if (!annotation.data?.expected) {
      return text;
    }

    // Verify the found text still matches
    const currentText = text.slice(annotation.range.start, annotation.range.end);
    if (currentText !== annotation.data.found) {
      // Text has changed since annotation was created
      return text;
    }

    const before = text.slice(0, annotation.range.start);
    const after = text.slice(annotation.range.end);
    return before + annotation.data.expected + after;
  }

  /**
   * Run a single rule against text
   */
  private runRule(rule: ALUPECRule, text: string): RuleResult {
    // Document-level rules with custom validation
    if (rule.validate) {
      return { rule, matches: rule.validate(text) };
    }

    // Guard: no pattern means no matches
    if (!rule.pattern) {
      return { rule, matches: [] };
    }

    const matches: RuleMatch[] = [];
    const requiresWordList = WORDLIST_RULE_IDS.has(rule.id);

    // Create a fresh regex to reset lastIndex
    const pattern = new RegExp(rule.pattern.source, rule.pattern.flags);

    let match;
    while ((match = pattern.exec(text)) !== null) {
      const matchedWord = match[0];

      // For word-list-aware rules, validate against word list
      if (requiresWordList) {
        const correctedForm = validateDigraphMatch(matchedWord, rule.id);

        // Skip if no correction found (not a false positive)
        if (!correctedForm) {
          // Prevent infinite loop on zero-length matches
          if (matchedWord.length === 0) {
            pattern.lastIndex++;
          }
          continue;
        }

        // Add match with the validated correction
        matches.push({
          start: match.index,
          end: match.index + matchedWord.length,
          found: matchedWord,
          expected: correctedForm,
        });
      } else {
        // Standard rule processing
        const ruleMatch: RuleMatch = {
          start: match.index,
          end: match.index + matchedWord.length,
          found: matchedWord,
        };

        // Calculate expected value if autofix is available
        if (rule.autofix) {
          ruleMatch.expected = matchedWord.replace(
            rule.autofix.search,
            rule.autofix.replace
          );
        }

        matches.push(ruleMatch);
      }

      // Prevent infinite loop on zero-length matches
      if (matchedWord.length === 0) {
        pattern.lastIndex++;
      }
    }

    return { rule, matches };
  }
}

/**
 * Create a new ALUPECLinter instance
 */
export function createLinter(): ALUPECLinter {
  return new ALUPECLinter();
}
