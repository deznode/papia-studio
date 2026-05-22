/**
 * Calque Rules
 *
 * Detects Portuguese/English calques (borrowed forms) that have
 * preferred Kriolu equivalents in ALUPEC.
 *
 * These are warnings since the calques may be understood,
 * but the Kriolu forms are preferred.
 */

import type { ALUPECRule } from "../types.js";
import { unicodeWord } from "../regex-utils.js";

/**
 * Rule: mas → ma
 *
 * Portuguese "mas" (but) should be Kriolu "ma".
 */
export const MAS_RULE: ALUPECRule = {
  id: "ALUPEC_CALQUE_MAS",
  name: "Prefer ma over mas",
  category: "calque",
  severity: "warning",
  message: "Use 'ma' instead of 'mas' for 'but' in Kriolu",
  pattern: new RegExp(unicodeWord("mas"), "giu"),
};

/**
 * Rule: porque/porkê → pamodi
 *
 * Portuguese "porque" or "porkê" (because) should be
 * Kriolu "pamodi" or "pabia".
 */
export const PORQUE_RULE: ALUPECRule = {
  id: "ALUPEC_CALQUE_PORQUE",
  name: "Prefer pamodi over porque",
  category: "calque",
  severity: "warning",
  message:
    "Use 'pamodi' or 'pabia' instead of 'porque/porkê' for 'because' in Kriolu",
  pattern: new RegExp(unicodeWord("(porque|porkê)"), "giu"),
};

/**
 * Rule: não/nao → ka
 *
 * Portuguese "não" or "nao" (no/not) should be Kriolu "ka".
 * The negation marker in Kriolu is "ka" placed before the verb.
 *
 * NOTE: Full negation syntax (ka-before-verb validation) is implemented
 * in ka-negation.ts (KA_POSITION_RULE and NPI_CONCORD_RULE).
 */
export const NAO_RULE: ALUPECRule = {
  id: "ALUPEC_CALQUE_NAO",
  name: "Prefer ka over não",
  category: "calque",
  severity: "warning",
  message: "Use 'ka' instead of 'não/nao' for negation in Kriolu",
  pattern: new RegExp(unicodeWord("(não|nao)"), "giu"),
};

/**
 * All calque rules
 */
export const CALQUE_RULES: ALUPECRule[] = [MAS_RULE, PORQUE_RULE, NAO_RULE];
