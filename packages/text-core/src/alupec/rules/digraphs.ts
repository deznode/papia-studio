/**
 * Digraph Rules
 *
 * ALUPEC uses specific digraphs for certain sounds:
 * - tx for /tʃ/ (like English "ch" in "church")
 * - dj for /dʒ/ (like English "j" in "judge")
 * - lh for /ʎ/ (like Spanish "ll")
 * - nh for /ɲ/ (like Spanish "ñ")
 *
 * Phase 1 implemented ch→tx (high confidence without word list).
 * Phase 1b adds j→dj, li→lh, ni→nh with word list validation.
 */

import type { ALUPECRule } from '../types';
import { findDjForm, findLhForm, findNhForm } from '../wordlist';

/**
 * Rule: ch + vowel at word start should be 'tx'
 *
 * ALUPEC uses 'tx' for the /tʃ/ sound (like English "ch" in "church").
 * Portuguese influence often leads to using 'ch' instead.
 *
 * Examples:
 * - chiga → txiga (arrive)
 * - chora → txora (cry)
 * - chefo → txefo (boss, borrowed from Portuguese)
 *
 * Pattern: Word boundary + 'ch' + vowel (a, e, i, o, u)
 * This catches the most common cases while avoiding false positives.
 */
export const CH_TO_TX_RULE: ALUPECRule = {
  id: 'ALUPEC_DIGRAPH_TX',
  name: 'Use tx instead of ch',
  category: 'digraph',
  severity: 'error',
  message: "Use 'tx' instead of 'ch' for /tʃ/ sound in ALUPEC",
  pattern: /\bch(?=[aeiouáéíóú])/gi,
  autofix: {
    search: /ch/gi,
    replace: 'tx',
  },
};

/**
 * Rule: j → dj for /dʒ/ sound
 *
 * Portuguese-influenced "j" should often be "dj" in ALUPEC for
 * the /dʒ/ sound (like English "j" in "judge").
 *
 * This rule uses word list validation to avoid false positives.
 * Only flags words where the dj-form exists in the word list.
 *
 * Examples:
 * - janta → djanta (dinner)
 * - jinela → djinela (window)
 * - BUT: ja stays ja (already - no dj form)
 *
 * NOTE: This rule's pattern matches candidates; actual validation
 * happens in the linter via word list lookup.
 */
export const J_TO_DJ_RULE: ALUPECRule = {
  id: 'ALUPEC_DIGRAPH_DJ',
  name: 'Use dj instead of j for /dʒ/ sound',
  category: 'digraph',
  severity: 'error',
  message: "Use 'dj' instead of 'j' for /dʒ/ sound in ALUPEC",
  // Match word-initial j followed by vowel
  pattern: /\bj[aeiouáéíóú]\w*/gi,
  // No autofix - requires word list validation in linter
};

/**
 * Rule: li/ly → lh for /ʎ/ sound
 *
 * Portuguese "li" or "ly" before vowels should often be "lh"
 * in ALUPEC for the /ʎ/ sound (like Spanish "ll").
 *
 * This rule uses word list validation to avoid false positives.
 *
 * Examples:
 * - familia → familha (family)
 * - filio → filhu (son)
 * - BUT: lista stays lista (list - no lh form)
 */
export const LI_TO_LH_RULE: ALUPECRule = {
  id: 'ALUPEC_DIGRAPH_LH',
  name: 'Use lh instead of li/ly for /ʎ/ sound',
  category: 'digraph',
  severity: 'warning',
  message: "Consider 'lh' instead of 'li/ly' for /ʎ/ sound in ALUPEC",
  // Match words containing li or ly followed by vowel
  pattern: /\b\w*l[iy][aeiouáéíóú]\w*/gi,
  // No autofix - requires word list validation in linter
};

/**
 * Rule: ni/ny → nh for /ɲ/ sound
 *
 * Patterns like "ni" or "ny" should often use "nh" in ALUPEC
 * for the /ɲ/ sound (like Spanish "ñ").
 *
 * This rule uses word list validation to avoid false positives.
 *
 * Examples:
 * - ninho → ninhu (nest) - already correct
 * - BUT flags incorrect patterns like "nino" if "ninho" exists
 */
export const NI_TO_NH_RULE: ALUPECRule = {
  id: 'ALUPEC_DIGRAPH_NH',
  name: 'Use nh for /ɲ/ sound',
  category: 'digraph',
  severity: 'warning',
  message: "Consider 'nh' for /ɲ/ sound in ALUPEC",
  // Match words containing ni or ny (excluding already-nh words)
  pattern: /\b\w*n[iy][aeiouáéíóú]\w*/gi,
  // No autofix - requires word list validation in linter
};

/**
 * Word-list-aware digraph rules
 *
 * These rules require word list validation and are processed
 * specially in the linter to filter out false positives.
 */
export const WORDLIST_DIGRAPH_RULES: ALUPECRule[] = [
  J_TO_DJ_RULE,
  LI_TO_LH_RULE,
  NI_TO_NH_RULE,
];

/**
 * Helper to validate a digraph match against word list
 * Returns the corrected form if valid, undefined otherwise.
 */
export function validateDigraphMatch(
  word: string,
  ruleId: string
): string | undefined {
  switch (ruleId) {
    case 'ALUPEC_DIGRAPH_DJ':
      return findDjForm(word);
    case 'ALUPEC_DIGRAPH_LH':
      return findLhForm(word);
    case 'ALUPEC_DIGRAPH_NH':
      return findNhForm(word);
    default:
      return undefined;
  }
}

/**
 * All digraph rules
 *
 * Includes both high-confidence rules (ch→tx) and word-list-aware
 * rules (j→dj, li→lh, ni→nh).
 *
 * Note: Word-list-aware rules are filtered in the linter.
 */
export const DIGRAPH_RULES: ALUPECRule[] = [
  CH_TO_TX_RULE,
  ...WORDLIST_DIGRAPH_RULES,
];
