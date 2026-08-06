/**
 * ALUPEC Linting Module
 *
 * Provides ALUPEC orthography validation for Kriolu text.
 */

import type { ALUPECRule } from "./types.js";
import { FORBIDDEN_CHAR_RULES } from "./rules/forbidden-chars.js";
import { C_ELISION_RULES } from "./rules/c-elimination.js";
import { DIGRAPH_RULES } from "./rules/digraphs.js";
import { CALQUE_RULES } from "./rules/calques.js";
import { FUNCTION_WORD_RULES } from "./rules/function-words.js";
import { TMA_RULES } from "./rules/tma-consistency.js";
import { NEGATION_RULES } from "./rules/ka-negation.js";
import { PHONOLOGY_RULES } from "./rules/phonology.js";
import { VARIANT_CORRECTION_RULES } from "./rules/variant-correction.js";

// Types
export type {
  ALUPECRule,
  DialectPreference,
  RuleCategory,
  RuleContext,
  RuleMatch,
  RuleResult,
  RuleScope,
} from "./types.js";

// Linter
export { ALUPECLinter, createLinter, DEFAULT_LINT_POLICY } from "./linter.js";
export type { CreateLinterOptions, LintPolicy } from "./linter.js";

// Skip mask (shared by AND + DIGRAPH rule families)
export { buildSkipMask } from "./skip-mask.js";

// Proper-noun / brand allowlist (composable by downstream tools)
export { PROPER_NOUNS, isProperNoun } from "./proper-nouns.js";

// Unicode word-boundary helpers (single source of truth for word chars)
export {
  UNICODE_WORD_CHAR,
  UNICODE_WORD_BEFORE,
  UNICODE_WORD_AFTER,
  unicodeWord,
  escapeRegExp,
} from "./regex-utils.js";

// Word-boundary expansion (editor decorations, allowlist checks)
export { getFullWord, getFullWordRange, type WordRange } from "./word-utils.js";

// Rules
export {
  FORBIDDEN_CHAR_RULES,
  CEDILLA_RULE,
  TILDE_O_RULE,
  TILDE_A_RULE,
  TILDE_N_RULE,
  CIRCUMFLEX_GRAVE_RULE,
} from "./rules/forbidden-chars.js";

export {
  C_ELISION_RULES,
  C_HARD_RULE,
  C_SOFT_RULE,
  Q_RULE,
} from "./rules/c-elimination.js";

export {
  DIGRAPH_RULES,
  CH_TO_TX_RULE,
  J_TO_DJ_RULE,
  LI_TO_LH_RULE,
  NI_TO_NH_RULE,
  WORDLIST_DIGRAPH_RULES,
  validateDigraphMatch,
} from "./rules/digraphs.js";

export {
  CALQUE_RULES,
  MAS_RULE,
  PORQUE_RULE,
  NAO_RULE,
} from "./rules/calques.js";

export {
  FUNCTION_WORD_RULES,
  PRA_RULE,
  N_APOSTROPHE_RULE,
  K_APOSTROPHE_RULE,
  D_APOSTROPHE_RULE,
  AND_CONSISTENCY_RULE,
  AND_COPULA_RULE,
  AND_NP_NUDGE_RULE,
} from "./rules/function-words.js";

export { TMA_RULES, TMA_CONSISTENCY_RULE } from "./rules/tma-consistency.js";

export {
  NEGATION_RULES,
  NPI_CONCORD_RULE,
  KA_POSITION_RULE,
  NAU_CROSSOVER_RULE,
} from "./rules/ka-negation.js";

export { PHONOLOGY_RULES, PHONOLOGY_RULE } from "./rules/phonology.js";

export {
  VARIANT_CORRECTION_RULE,
  VARIANT_CORRECTION_RULES,
} from "./rules/variant-correction.js";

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
} from "./wordlist.js";

export type {
  WordEntry,
  WordList,
  WordListStats,
  DialectVariants,
  PartOfSpeech,
  Dialect,
} from "./wordlist.js";

// Merged word list (bundled + user words)
export { MergedWordList, createMergedWordList } from "./wordlist-merged.js";

export type {
  UserWordEntry,
  MergedWordEntry,
  WordCorrectionOverlay,
} from "./wordlist-merged.js";

/**
 * All ALUPEC rules combined.
 *
 * Order is by family and is not load-bearing for correctness — the linter
 * collects matches from every rule independently (no first-match-wins). Where
 * two families could fire on the same token, the narrower rule carves the
 * broader one out explicitly (e.g. `C_ELISION_RULES` defers `co`/`porque` to
 * the function-word/calque rules), so emission order does not change results.
 */
export const ALL_ALUPEC_RULES: ALUPECRule[] = [
  ...FORBIDDEN_CHAR_RULES,
  ...C_ELISION_RULES,
  ...DIGRAPH_RULES,
  ...CALQUE_RULES,
  ...FUNCTION_WORD_RULES,
  ...TMA_RULES,
  ...NEGATION_RULES,
  ...PHONOLOGY_RULES,
  ...VARIANT_CORRECTION_RULES,
];
