/**
 * Forbidden Characters Rules
 *
 * Detects Portuguese-style diacritics that are not valid in ALUPEC.
 * These characters should be replaced with ALUPEC equivalents.
 */

import type { ALUPECRule } from "../types.js";

/**
 * Rule: ç (cedilla) should be 's' in ALUPEC
 *
 * Portuguese uses ç for /s/ sound before a, o, u.
 * ALUPEC uses 's' consistently.
 */
export const CEDILLA_RULE: ALUPECRule = {
  id: "ALUPEC_CHAR_CEDILLA",
  name: "Cedilla not allowed",
  category: "forbidden-char",
  severity: "error",
  message: "Use 's' instead of 'ç' in ALUPEC",
  pattern: /ç/gi,
};

/**
 * Rule: õ (o with tilde) should be 'on' in ALUPEC
 *
 * Portuguese nasal vowel õ is written as 'on' in ALUPEC.
 */
export const TILDE_O_RULE: ALUPECRule = {
  id: "ALUPEC_CHAR_TILDE_O",
  name: "Tilde-O not allowed",
  category: "forbidden-char",
  severity: "error",
  message: "Use 'on' instead of 'õ' in ALUPEC",
  pattern: /õ/gi,
};

/**
 * Rule: ã (a with tilde) - warn only
 *
 * Portuguese nasal vowel ã is typically 'an' in ALUPEC,
 * but some words may use it differently. Flag for review.
 *
 * INTENTIONAL no-autofix: `ã` stays `warning` with no `computeExpected` case
 * while its siblings `ç` (CEDILLA) and `õ` (TILDE_O) are `error` + autofix.
 * This is a deliberate decision, NOT an oversight — `ã`→`an` is contextual
 * (the correct ALUPEC spelling depends on the word), so there is no safe
 * mechanical rewrite. The `CIRCUMFLEX_GRAVE_RULE` below follows the same
 * warning/no-autofix posture for the same reason. See ADR-0019 (§4).
 */
export const TILDE_A_RULE: ALUPECRule = {
  id: "ALUPEC_CHAR_TILDE_A",
  name: "Tilde-A needs review",
  category: "forbidden-char",
  severity: "warning",
  message: "Consider using 'an' instead of 'ã' - verify ALUPEC spelling",
  pattern: /ã/gi,
  // No autofix - contextual
};

/**
 * Rule: ñ (n with tilde) should be 'nh' in ALUPEC
 *
 * Spanish/Portuguese ñ maps to the ALUPEC digraph 'nh' for the /ɲ/ sound
 * (e.g. `niño` → `ninhu`). Error severity with autofix wired in
 * `linter.ts::computeExpected` (`ALUPEC_CHAR_TILDE_N → nh`); the case-preserving
 * `applyFix` chokepoint title-cases `Ñ`→`Nh` like the sibling CEDILLA rule.
 */
export const TILDE_N_RULE: ALUPECRule = {
  id: "ALUPEC_CHAR_TILDE_N",
  name: "Tilde-N not allowed",
  category: "forbidden-char",
  severity: "error",
  message: "Use 'nh' instead of 'ñ' in ALUPEC",
  pattern: /ñ/gi,
};

/**
 * Rule: circumflex/grave accents (â ê î ô û à) - warn only
 *
 * ALUPEC marks stress with ACUTE accents only (á é í ó ú). The Portuguese
 * circumflex (â ê î ô û) and grave (à) marks are interference and need
 * contextual review — the correct ALUPEC spelling depends on the word, so
 * there is no mechanical autofix (mirrors `TILDE_A_RULE`).
 *
 * Single rule with a character-class pattern; the offending mark is surfaced
 * via the annotation's `data.found`. NO `computeExpected` case (contextual).
 */
export const CIRCUMFLEX_GRAVE_RULE: ALUPECRule = {
  id: "ALUPEC_CHAR_CIRCUMFLEX_GRAVE",
  name: "Circumflex/grave accent needs review",
  category: "forbidden-char",
  severity: "warning",
  message:
    "Circumflex/grave accents (â ê î ô û à) aren't used in ALUPEC — only acute accents (á é í ó ú); verify spelling",
  pattern: /[âêîôûà]/giu,
  // No autofix - contextual
};

/**
 * All forbidden character rules
 */
export const FORBIDDEN_CHAR_RULES: ALUPECRule[] = [
  CEDILLA_RULE,
  TILDE_O_RULE,
  TILDE_A_RULE,
  TILDE_N_RULE,
  CIRCUMFLEX_GRAVE_RULE,
];
