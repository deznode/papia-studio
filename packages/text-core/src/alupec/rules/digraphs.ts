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

import type { ALUPECRule, RuleContext, RuleMatch } from "../types.js";
import { findDjForm, findLhForm, findNhForm } from "../wordlist.js";
import { UNICODE_WORD_BEFORE } from "../regex-utils.js";
import { isProperNoun } from "../proper-nouns.js";
import { getFullWord } from "../word-utils.js";
import { isParentheticalGloss } from "../parenthetical-gloss.js";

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
 * Brand allowlist: tokens like `ChatGPT`, `Chrome`, `Cherokee` are skipped
 * via `isProperNoun(getFullWord(...))`. See proper-nouns.ts.
 */
const CH_TO_TX_PATTERN = new RegExp(
  `${UNICODE_WORD_BEFORE}ch(?=[aeiouáéíóú])`,
  "giu"
);

function chToTxReplacement(matched: string): string {
  return matched === "CH" ? "TX" : matched === "Ch" ? "Tx" : "tx";
}

function validateChToTx(text: string, ctx: RuleContext): RuleMatch[] {
  const matches: RuleMatch[] = [];
  for (const m of text.matchAll(CH_TO_TX_PATTERN)) {
    if (m.index === undefined) continue;
    if (ctx.skipMask[m.index]) continue;
    const fullWord = getFullWord(text, m.index, m.index + m[0].length);
    if (isProperNoun(fullWord)) continue;
    // FR-007: skip English-jargon translation glosses, e.g. `enkadea (chain)`.
    // Re-derive the full-word offsets so the gloss heuristic can inspect the
    // surrounding parenthetical context.
    let fullStart = m.index;
    while (fullStart > 0 && /[\p{L}\p{N}\p{M}_]/u.test(text[fullStart - 1]!))
      fullStart--;
    const fullEnd = fullStart + fullWord.length;
    if (isParentheticalGloss(text, fullStart, fullEnd)) {
      continue;
    }
    matches.push({
      start: m.index,
      end: m.index + m[0].length,
      found: m[0],
      expected: chToTxReplacement(m[0]),
    });
  }
  return matches;
}

export const CH_TO_TX_RULE: ALUPECRule = {
  id: "ALUPEC_DIGRAPH_TX",
  name: "Use tx instead of ch",
  category: "digraph",
  severity: "error",
  message: "Use 'tx' instead of 'ch' for /tʃ/ sound in ALUPEC",
  validate: validateChToTx,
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
  id: "ALUPEC_DIGRAPH_DJ",
  name: "Use dj instead of j for /dʒ/ sound",
  category: "digraph",
  severity: "error",
  message: "Use 'dj' instead of 'j' for /dʒ/ sound in ALUPEC",
  // Match word-initial j followed by vowel
  pattern: new RegExp(`${UNICODE_WORD_BEFORE}j[aeiouáéíóú]\\w*`, "giu"),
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
  id: "ALUPEC_DIGRAPH_LH",
  name: "Use lh instead of li/ly for /ʎ/ sound",
  category: "digraph",
  severity: "warning",
  message: "Consider 'lh' instead of 'li/ly' for /ʎ/ sound in ALUPEC",
  // Match words containing li or ly followed by vowel
  pattern: new RegExp(`${UNICODE_WORD_BEFORE}\\w*l[iy][aeiouáéíóú]\\w*`, "giu"),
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
  id: "ALUPEC_DIGRAPH_NH",
  name: "Use nh for /ɲ/ sound",
  category: "digraph",
  severity: "warning",
  message: "Consider 'nh' for /ɲ/ sound in ALUPEC",
  // Match words containing ni or ny (excluding already-nh words)
  pattern: new RegExp(`${UNICODE_WORD_BEFORE}\\w*n[iy][aeiouáéíóú]\\w*`, "giu"),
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
    case "ALUPEC_DIGRAPH_DJ":
      return findDjForm(word);
    case "ALUPEC_DIGRAPH_LH":
      return findLhForm(word);
    case "ALUPEC_DIGRAPH_NH":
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
