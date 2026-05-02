/**
 * ALUPEC Linting Module
 *
 * Provides ALUPEC orthography validation for Kriolu text.
 */

import type { ALUPECRule } from './types';
import { FORBIDDEN_CHAR_RULES } from './rules/forbidden-chars';
import { DIGRAPH_RULES } from './rules/digraphs';
import { CALQUE_RULES } from './rules/calques';
import { FUNCTION_WORD_RULES } from './rules/function-words';
import { TMA_RULES } from './rules/tma-consistency';
import { NEGATION_RULES } from './rules/ka-negation';
import { PHONOLOGY_RULES } from './rules/phonology';

// Types
export type {
  ALUPECRule,
  DialectPreference,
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

export {
  DIGRAPH_RULES,
  CH_TO_TX_RULE,
  J_TO_DJ_RULE,
  LI_TO_LH_RULE,
  NI_TO_NH_RULE,
  WORDLIST_DIGRAPH_RULES,
  validateDigraphMatch,
} from './rules/digraphs';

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
  I_TO_E_RULE,
} from './rules/function-words';

export {
  TMA_RULES,
  TMA_CONSISTENCY_RULE,
} from './rules/tma-consistency';

export {
  NEGATION_RULES,
  NPI_CONCORD_RULE,
  KA_POSITION_RULE,
} from './rules/ka-negation';

export {
  PHONOLOGY_RULES,
  PHONOLOGY_RULE,
} from './rules/phonology';

// Word list utilities
export {
  getWordList,
  getEntries,
  hasWord,
  getEntry,
  isOrthographicVariant,
  getOrthographicCorrection,
  isDialectVariant,
  getDialectVariants,
  getOrthographicVariants,
  getSynonyms,
  hasDigraph,
  getWordsWithDigraph,
  isVerb,
  isNoun,
  getWordsByPos,
  searchByPrefix,
  findDjForm,
  findLhForm,
  findNhForm,
  getStats,
  getVerbSet,
  getNonVerbSet,
} from './wordlist';

export type {
  WordEntry,
  WordList,
  WordListStats,
  DialectVariants,
  PartOfSpeech,
  Dialect,
} from './wordlist';

// Merged word list (bundled + user words)
export {
  MergedWordList,
  createMergedWordList,
} from './wordlist-merged';

export type {
  UserWordEntry,
  MergedWordEntry,
  WordCorrectionOverlay,
} from './wordlist-merged';

/** All ALUPEC rules combined */
export const ALL_ALUPEC_RULES: ALUPECRule[] = [
  ...FORBIDDEN_CHAR_RULES,
  ...DIGRAPH_RULES,
  ...CALQUE_RULES,
  ...FUNCTION_WORD_RULES,
  ...TMA_RULES,
  ...NEGATION_RULES,
  ...PHONOLOGY_RULES,
];
