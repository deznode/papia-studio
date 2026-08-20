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
 * Rule: mas → ma (detect-only)
 *
 * Kriolu prefers `ma` for the conjunction "but"; `mas` in that sense is
 * Portuguese interference.
 *
 * BOTH WORDS ARE HOMOGRAPHS (#189, resolved 2026-08-19 by native-speaker
 * ruling) — `mas` is also the correct comparative "more", and `ma` is also an
 * unrelated adjective "bad". Per ADR-0032 the four senses are the wordlist's to
 * state, not this comment's: see the `mas`/`ma` entries in `alupec-wordlist.json`
 * for the authoritative pos/gloss/`alupec_verified` per record (generated from
 * `arkhe/audit/wordlist-additions.json` with `_new_sense: true`, because the
 * merge is keyed on the bare headword — same mechanism as `ku`).
 *
 * INTENTIONAL no-autofix: there is deliberately NO `computeExpected` case for
 * this rule, so `applyFix` is a no-op. This is a decision, NOT an oversight —
 * the bare word-boundary pattern has no context check, so it also fires on the
 * correct comparative, which is the common case. Autofixing would rewrite meaning
 * under the guise of a typo fix. The homograph finding makes the context-aware
 * rule (#172) more urgent, not less: it is the only way to stop flagging correct
 * comparatives while still discouraging the calqued conjunction.
 *
 * Defuse-first per spec 042, matching `C_HARD_RULE` (c-elimination.ts) and
 * `TILDE_A_RULE` (forbidden-chars.ts). A context-aware rule needs clause-boundary
 * detection (`CLAUSE_BOUNDARY_PATTERN`, ka-negation.ts) and is tracked separately.
 */
export const MAS_RULE: ALUPECRule = {
  id: "ALUPEC_CALQUE_MAS",
  name: "Prefer ma over mas",
  category: "calque",
  severity: "warning",
  message:
    "If this 'mas' means 'but', use 'ma' — 'mas' is also the comparative 'more'; verify meaning",
  pattern: new RegExp(unicodeWord("mas"), "giu"),
  // No autofix - contextual
};

/**
 * Rule: porque/porkê → pamodi
 *
 * Portuguese "porque" or "porkê" (because) should be Kriolu "pamodi".
 */
export const PORQUE_RULE: ALUPECRule = {
  id: "ALUPEC_CALQUE_PORQUE",
  name: "Prefer pamodi over porque",
  category: "calque",
  severity: "warning",
  message: "Use 'pamodi' instead of 'porque/porkê' for 'because' in Kriolu",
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
