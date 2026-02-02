/**
 * ALUPECLinter - ALUPEC orthography linter
 *
 * Validates Kriolu text against ALUPEC rules and produces annotations.
 *
 * Phase 1b adds word-list-aware filtering for digraph rules to
 * reduce false positives.
 */

import { nanoid } from 'nanoid';
import type { ALUPECRule, RuleResult, RuleMatch, DialectPreference } from './types';
import type { Annotation } from '../annotations';
import {
  WORDLIST_DIGRAPH_RULES,
  validateDigraphMatch,
} from './rules/digraphs';

/** IDs of rules that require word list validation */
const WORDLIST_RULE_IDS = new Set(WORDLIST_DIGRAPH_RULES.map((r) => r.id));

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

  lint(text: string, options?: { dialect?: DialectPreference }): Annotation[] {
    const dialect = options?.dialect;
    const annotations: Annotation[] = [];

    for (const rule of this.rules) {
      // Skip rules that don't match the selected dialect
      if (dialect && dialect !== 'general' && rule.dialect && rule.dialect !== dialect) {
        continue;
      }

      const result = this.runRule(rule, text, dialect);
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

  applyFix(text: string, annotation: Annotation): string {
    if (!annotation.data?.expected) {
      return text;
    }

    const currentText = text.slice(annotation.range.start, annotation.range.end);
    if (currentText !== annotation.data.found) {
      return text;
    }

    const before = text.slice(0, annotation.range.start);
    const after = text.slice(annotation.range.end);
    return before + annotation.data.expected + after;
  }

  private runRule(rule: ALUPECRule, text: string, dialect?: DialectPreference): RuleResult {
    if (rule.validate) {
      return { rule, matches: rule.validate(text, dialect) };
    }

    if (!rule.pattern) {
      return { rule, matches: [] };
    }

    const matches: RuleMatch[] = [];
    const requiresWordList = WORDLIST_RULE_IDS.has(rule.id);

    const pattern = new RegExp(rule.pattern.source, rule.pattern.flags);

    let match;
    while ((match = pattern.exec(text)) !== null) {
      const matchedWord = match[0];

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
        const ruleMatch: RuleMatch = {
          start: match.index,
          end: match.index + matchedWord.length,
          found: matchedWord,
        };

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

export function createLinter(): ALUPECLinter {
  return new ALUPECLinter();
}
