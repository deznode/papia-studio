/**
 * Function Word Rules
 *
 * Detects Portuguese-influenced contractions and alternative spellings
 * for common function words. These have preferred ALUPEC forms.
 *
 * Phase 1b adds the i→e conjunction rule with word boundary heuristics.
 */

import type { ALUPECRule } from '../types';

/**
 * Rule: pra/p' → pa
 *
 * Portuguese "para" contracted as "pra" or "p'" should be
 * Kriolu "pa" (for/to preposition).
 */
export const PRA_RULE: ALUPECRule = {
  id: 'ALUPEC_FUNC_PRA',
  name: "Prefer pa over pra/p'",
  category: 'function-word',
  severity: 'warning',
  message: "Use 'pa' instead of 'pra' or 'p'' for 'for/to' in Kriolu",
  // Use lookahead/lookbehind instead of \b for apostrophe patterns
  pattern: /(?<=^|\s)(pra|p')(?=\s|$|[.,!?:;])/gi,
  autofix: {
    search: /(?<=^|\s)(pra|p')(?=\s|$|[.,!?:;])/gi,
    replace: 'pa',
  },
};

/**
 * Rule: n' → na
 *
 * Contracted "n'" should be written as "na" (in the).
 */
export const N_APOSTROPHE_RULE: ALUPECRule = {
  id: 'ALUPEC_FUNC_N_APOSTROPHE',
  name: "Prefer na over n'",
  category: 'function-word',
  severity: 'warning',
  message: "Use 'na' instead of 'n'' for 'in the' in Kriolu",
  // Use lookahead/lookbehind instead of \b for apostrophe patterns
  pattern: /(?<=^|\s)n'(?=\s|$|[.,!?:;])/gi,
  autofix: {
    search: /(?<=^|\s)n'(?=\s|$|[.,!?:;])/gi,
    replace: 'na',
  },
};

/**
 * Rule: k'/co → ku
 *
 * Contracted "k'" or Portuguese-influenced "co" should be
 * Kriolu "ku" (with).
 */
export const K_APOSTROPHE_RULE: ALUPECRule = {
  id: 'ALUPEC_FUNC_K_APOSTROPHE',
  name: "Prefer ku over k'/co",
  category: 'function-word',
  severity: 'warning',
  message: "Use 'ku' instead of 'k'' or 'co' for 'with' in Kriolu",
  // Use lookahead/lookbehind instead of \b for apostrophe patterns
  pattern: /(?<=^|\s)(k'|co)(?=\s|$|[.,!?:;])/gi,
  autofix: {
    search: /(?<=^|\s)(k'|co)(?=\s|$|[.,!?:;])/gi,
    replace: 'ku',
  },
};

/**
 * Rule: d' → di
 *
 * Contracted "d'" should be written as "di" (of).
 */
export const D_APOSTROPHE_RULE: ALUPECRule = {
  id: 'ALUPEC_FUNC_D_APOSTROPHE',
  name: "Prefer di over d'",
  category: 'function-word',
  severity: 'warning',
  message: "Use 'di' instead of 'd'' for 'of' in Kriolu",
  // Use lookahead/lookbehind instead of \b for apostrophe patterns
  pattern: /(?<=^|\s)d'(?=\s|$|[.,!?:;])/gi,
  autofix: {
    search: /(?<=^|\s)d'(?=\s|$|[.,!?:;])/gi,
    replace: 'di',
  },
};

/**
 * Rule: i → e for "and" conjunction
 *
 * Portuguese-influenced "i" used as "and" should be "e" in ALUPEC.
 *
 * This is a warning-level rule because:
 * 1. "i" can be a pronoun in some contexts
 * 2. Some dialectal variation exists
 *
 * Pattern: Standalone "i" between word boundaries
 * - "pai i mae" → "pai e mae" (father and mother)
 * - BUT: "mininu" should not flag the "i" inside the word
 *
 * Heuristics:
 * - Only match isolated "i" (surrounded by spaces/punctuation)
 * - Exclude "i" at start of sentence (likely pronoun)
 */
export const I_TO_E_RULE: ALUPECRule = {
  id: 'ALUPEC_FUNC_I_TO_E',
  name: "Prefer e over i for 'and'",
  category: 'function-word',
  severity: 'warning',
  message: "Use 'e' instead of 'i' for 'and' conjunction in Kriolu",
  // Match standalone "i" not at start of text (likely conjunction)
  // Uses lookbehind for space/punctuation and lookahead for space/punctuation
  pattern: /(?<=\s)i(?=\s)/gi,
  autofix: {
    search: /(?<=\s)i(?=\s)/gi,
    replace: 'e',
  },
};

/**
 * All function word rules
 */
export const FUNCTION_WORD_RULES: ALUPECRule[] = [
  PRA_RULE,
  N_APOSTROPHE_RULE,
  K_APOSTROPHE_RULE,
  D_APOSTROPHE_RULE,
  I_TO_E_RULE,
];
