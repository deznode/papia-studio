/**
 * Forbidden Characters Rules
 *
 * Detects Portuguese-style diacritics that are not valid in ALUPEC.
 * These characters should be replaced with ALUPEC equivalents.
 */

import type { ALUPECRule } from '../types';

/**
 * Rule: ç (cedilla) should be 's' in ALUPEC
 *
 * Portuguese uses ç for /s/ sound before a, o, u.
 * ALUPEC uses 's' consistently.
 */
export const CEDILLA_RULE: ALUPECRule = {
  id: 'ALUPEC_CHAR_CEDILLA',
  name: 'Cedilla not allowed',
  category: 'forbidden-char',
  severity: 'error',
  message: "Use 's' instead of 'ç' in ALUPEC",
  pattern: /ç/gi,
  autofix: {
    search: /ç/gi,
    replace: 's',
  },
};

/**
 * Rule: õ (o with tilde) should be 'on' in ALUPEC
 *
 * Portuguese nasal vowel õ is written as 'on' in ALUPEC.
 */
export const TILDE_O_RULE: ALUPECRule = {
  id: 'ALUPEC_CHAR_TILDE_O',
  name: 'Tilde-O not allowed',
  category: 'forbidden-char',
  severity: 'error',
  message: "Use 'on' instead of 'õ' in ALUPEC",
  pattern: /õ/gi,
  autofix: {
    search: /õ/gi,
    replace: 'on',
  },
};

/**
 * Rule: ã (a with tilde) - warn only
 *
 * Portuguese nasal vowel ã is typically 'an' in ALUPEC,
 * but some words may use it differently. Flag for review.
 *
 * NOTE: No autofix - requires contextual review.
 */
export const TILDE_A_RULE: ALUPECRule = {
  id: 'ALUPEC_CHAR_TILDE_A',
  name: 'Tilde-A needs review',
  category: 'forbidden-char',
  severity: 'warning',
  message: "Consider using 'an' instead of 'ã' - verify ALUPEC spelling",
  pattern: /ã/gi,
  // No autofix - contextual
};

/**
 * All forbidden character rules
 */
export const FORBIDDEN_CHAR_RULES: ALUPECRule[] = [
  CEDILLA_RULE,
  TILDE_O_RULE,
  TILDE_A_RULE,
];
