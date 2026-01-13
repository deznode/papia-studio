/**
 * ALUPEC Linting Module
 *
 * Provides ALUPEC orthography validation for Kriolu text.
 */

// Types
export type {
  ALUPECRule,
  RuleCategory,
  RuleMatch,
  RuleResult,
} from './types';

// Linter
export { ALUPECLinter, createLinter } from './linter';

// Rules
export {
  FORBIDDEN_CHAR_RULES,
  CEDILLA_RULE,
  TILDE_O_RULE,
  TILDE_A_RULE,
} from './rules/forbidden-chars';

export { DIGRAPH_RULES, CH_TO_TX_RULE } from './rules/digraphs';

export {
  CALQUE_RULES,
  MAS_RULE,
  PORQUE_RULE,
  NAO_RULE,
} from './rules/calques';

export {
  FUNCTION_WORD_RULES,
  PRA_RULE,
  N_APOSTROPHE_RULE,
  K_APOSTROPHE_RULE,
  D_APOSTROPHE_RULE,
} from './rules/function-words';

/**
 * All ALUPEC rules combined
 *
 * Use this to register all rules at once:
 * ```ts
 * const linter = createLinter();
 * linter.registerAll(ALL_ALUPEC_RULES);
 * ```
 */
import { FORBIDDEN_CHAR_RULES } from './rules/forbidden-chars';
import { DIGRAPH_RULES } from './rules/digraphs';
import { CALQUE_RULES } from './rules/calques';
import { FUNCTION_WORD_RULES } from './rules/function-words';

export const ALL_ALUPEC_RULES: import('./types').ALUPECRule[] = [
  ...FORBIDDEN_CHAR_RULES,
  ...DIGRAPH_RULES,
  ...CALQUE_RULES,
  ...FUNCTION_WORD_RULES,
];
