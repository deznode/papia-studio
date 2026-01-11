/**
 * Calque Rules
 *
 * Detects Portuguese/English calques (borrowed forms) that have
 * preferred Kriolu equivalents in ALUPEC.
 *
 * These are warnings since the calques may be understood,
 * but the Kriolu forms are preferred.
 */

import type { ALUPECRule } from '../types';

/**
 * Rule: mas → ma
 *
 * Portuguese "mas" (but) should be Kriolu "ma".
 */
export const MAS_RULE: ALUPECRule = {
  id: 'ALUPEC_CALQUE_MAS',
  name: 'Prefer ma over mas',
  category: 'calque',
  severity: 'warning',
  message: "Use 'ma' instead of 'mas' for 'but' in Kriolu",
  pattern: /\bmas\b/gi,
  autofix: {
    search: /mas/gi,
    replace: 'ma',
  },
};

/**
 * Rule: porque/porkê → pamodi
 *
 * Portuguese "porque" or "porkê" (because) should be
 * Kriolu "pamodi" or "pabia".
 */
export const PORQUE_RULE: ALUPECRule = {
  id: 'ALUPEC_CALQUE_PORQUE',
  name: 'Prefer pamodi over porque',
  category: 'calque',
  severity: 'warning',
  message: "Use 'pamodi' or 'pabia' instead of 'porque/porkê' for 'because' in Kriolu",
  pattern: /\b(porque|porkê)\b/gi,
  autofix: {
    search: /(porque|porkê)/gi,
    replace: 'pamodi',
  },
};

/**
 * Rule: não/nao → ka
 *
 * Portuguese "não" or "nao" (no/not) should be Kriolu "ka".
 * The negation marker in Kriolu is "ka" placed before the verb.
 *
 * NOTE: This is a simplified rule. Full negation syntax
 * (ka-before-verb validation) is deferred to Phase 1b.
 */
export const NAO_RULE: ALUPECRule = {
  id: 'ALUPEC_CALQUE_NAO',
  name: 'Prefer ka over não',
  category: 'calque',
  severity: 'warning',
  message: "Use 'ka' instead of 'não/nao' for negation in Kriolu",
  pattern: /\b(não|nao)\b/gi,
  autofix: {
    search: /(não|nao)/gi,
    replace: 'ka',
  },
};

/**
 * All calque rules
 */
export const CALQUE_RULES: ALUPECRule[] = [MAS_RULE, PORQUE_RULE, NAO_RULE];
