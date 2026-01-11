/**
 * Digraph Rules
 *
 * ALUPEC uses specific digraphs for certain sounds.
 * This file implements only high-confidence rules that won't
 * produce false positives without a word list.
 *
 * SCOPED FOR MVP: Only ch→tx at word-initial position before vowels.
 * See tasks.md "Deferred to Phase 1b" for rules requiring word lists.
 */

import type { ALUPECRule } from '../types';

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
 * All digraph rules
 *
 * NOTE: Additional digraph rules (j→dj, li→lh, nh) are deferred
 * to Phase 1b as they require word list validation to avoid
 * false positives.
 */
export const DIGRAPH_RULES: ALUPECRule[] = [CH_TO_TX_RULE];
