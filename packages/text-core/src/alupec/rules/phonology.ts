/**
 * Phonology Rules
 *
 * Detects structurally impossible phoneme combinations in Kriolu.
 * These sequences cannot occur in natural ALUPEC text and indicate
 * Portuguese/English interference or typos.
 *
 * ALUPEC digraphs (tx, dj, lh, nh) represent single phonemes.
 * Adjacent or doubled digraphs create impossible consonant clusters.
 */

import type { ALUPECRule, RuleMatch } from "../types.js";

/**
 * Impossible phoneme sequences in ALUPEC.
 *
 * Categories:
 * - Adjacent digraphs: two different digraphs next to each other
 * - Doubled digraphs: same digraph repeated immediately
 * - Invalid clusters: digraph + incompatible consonant
 */
const IMPOSSIBLE_SEQUENCES: string[] = [
  // Adjacent digraphs (different)
  "txdj",
  "djtx",
  "lhnh",
  "nhlh",
  "txlh",
  "txnh",
  "djlh",
  "djnh",
  "lhtx",
  "lhdj",
  "nhtx",
  "nhdj",
  // Doubled digraphs
  "txtx",
  "djdj",
  "lhlh",
  "nhnh",
  // Invalid clusters (digraph + incompatible consonant)
  "txsh",
  "djch",
  "shtx",
  "chdj",
];

/** Pre-joined alternation source — regex is built per call to avoid shared `lastIndex` state. */
const impossiblePatternSource = IMPOSSIBLE_SEQUENCES.join("|");

/**
 * Rule: Impossible phoneme combinations
 *
 * Detects structurally impossible sequences of ALUPEC digraphs
 * and consonant clusters that cannot occur in natural Kriolu.
 *
 * Uses document-level validation to scan for multi-character sequences.
 */
export const PHONOLOGY_RULE: ALUPECRule = {
  id: "ALUPEC_PHON_IMPOSSIBLE",
  name: "Impossible phoneme combination",
  category: "phonology",
  severity: "error",
  message: "Impossible phoneme combination in ALUPEC",
  validate(text: string): RuleMatch[] {
    const matches: RuleMatch[] = [];
    const pattern = new RegExp(impossiblePatternSource, "gi");
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text)) !== null) {
      matches.push({
        start: match.index,
        end: match.index + match[0].length,
        found: match[0],
      });
    }

    return matches;
  },
};

/** All phonology rules */
export const PHONOLOGY_RULES: ALUPECRule[] = [PHONOLOGY_RULE];
