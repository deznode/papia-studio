/**
 * Function Word Rules
 *
 * Detects Portuguese-influenced contractions and alternative spellings
 * for common function words. These have preferred ALUPEC forms.
 *
 * NOTE: The i→e rule is deferred to Phase 1b as it requires
 * context-aware matching to distinguish the "and" conjunction
 * from other uses of "i".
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
 * All function word rules
 *
 * NOTE: i→e rule is deferred to Phase 1b (requires context).
 * See tasks.md "Deferred to Phase 1b" section.
 */
export const FUNCTION_WORD_RULES: ALUPECRule[] = [
  PRA_RULE,
  N_APOSTROPHE_RULE,
  K_APOSTROPHE_RULE,
  D_APOSTROPHE_RULE,
];
