import { createLinter, ALL_ALUPEC_RULES } from "../alupec/index.js";
import type { DialectPreference } from "../alupec/index.js";

export interface ALUPECComplianceResult {
  /** Compliance score from 0.0 (all violations) to 1.0 (no violations) */
  score: number;
  /** Total number of ALUPEC violations found */
  violationCount: number;
  /** Total number of words in the text */
  wordCount: number;
  /** Violation count per rule ID */
  ruleBreakdown: Record<string, number>;
}

/**
 * Score a text for ALUPEC orthography compliance.
 *
 * Uses the full ALUPEC linter internally. Score formula:
 * `1 - (violations / words)`, clamped to [0, 1].
 *
 * Returns 1.0 for empty/whitespace-only text (no words = no violations possible).
 */
export function scoreALUPECCompliance(
  text: string,
  options?: { dialect?: DialectPreference }
): ALUPECComplianceResult {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  const wordCount = words.length;

  if (wordCount === 0) {
    return { score: 1.0, violationCount: 0, wordCount: 0, ruleBreakdown: {} };
  }

  const linter = createLinter();
  linter.registerAll(ALL_ALUPEC_RULES);
  const annotations = linter.lint(text, { dialect: options?.dialect });

  const violationCount = annotations.length;

  const ruleBreakdown: Record<string, number> = {};
  for (const a of annotations) {
    ruleBreakdown[a.rule_id] = (ruleBreakdown[a.rule_id] ?? 0) + 1;
  }

  const score = Math.max(0, Math.min(1, 1 - violationCount / wordCount));

  return { score, violationCount, wordCount, ruleBreakdown };
}
