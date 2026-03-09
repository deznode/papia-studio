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

import type { ALUPECRule, RuleMatch } from '../types';

/**
 * Impossible phoneme sequences in ALUPEC.
 *
 * Categories:
 * - Adjacent digraphs: two different digraphs next to each other
 * - Doubled digraphs: same digraph repeated immediately
 * - Invalid clusters: digraph + incompatible consonant
 */
const IMPOSSIBLE_SEQUENCES: { pattern: string; description: string }[] = [
  // Adjacent digraphs (different)
  { pattern: 'txdj', description: 'adjacent digraphs tx+dj' },
  { pattern: 'djtx', description: 'adjacent digraphs dj+tx' },
  { pattern: 'lhnh', description: 'adjacent digraphs lh+nh' },
  { pattern: 'nhlh', description: 'adjacent digraphs nh+lh' },
  { pattern: 'txlh', description: 'adjacent digraphs tx+lh' },
  { pattern: 'txnh', description: 'adjacent digraphs tx+nh' },
  { pattern: 'djlh', description: 'adjacent digraphs dj+lh' },
  { pattern: 'djnh', description: 'adjacent digraphs dj+nh' },
  { pattern: 'lhtx', description: 'adjacent digraphs lh+tx' },
  { pattern: 'lhdj', description: 'adjacent digraphs lh+dj' },
  { pattern: 'nhtx', description: 'adjacent digraphs nh+tx' },
  { pattern: 'nhdj', description: 'adjacent digraphs nh+dj' },

  // Doubled digraphs
  { pattern: 'txtx', description: 'doubled digraph tx' },
  { pattern: 'djdj', description: 'doubled digraph dj' },
  { pattern: 'lhlh', description: 'doubled digraph lh' },
  { pattern: 'nhnh', description: 'doubled digraph nh' },

  // Invalid clusters (digraph + incompatible consonant)
  { pattern: 'txsh', description: 'invalid cluster tx+sh' },
  { pattern: 'djch', description: 'invalid cluster dj+ch' },
  { pattern: 'shtx', description: 'invalid cluster sh+tx' },
  { pattern: 'chdj', description: 'invalid cluster ch+dj' },
];

/**
 * Build a single regex that matches any impossible sequence.
 * Case-insensitive to catch mixed-case typos.
 */
const impossiblePattern = new RegExp(
  IMPOSSIBLE_SEQUENCES.map((s) => s.pattern).join('|'),
  'gi'
);

/**
 * Rule: Impossible phoneme combinations
 *
 * Detects structurally impossible sequences of ALUPEC digraphs
 * and consonant clusters that cannot occur in natural Kriolu.
 *
 * Uses document-level validation to scan for multi-character sequences.
 */
export const PHONOLOGY_RULE: ALUPECRule = {
  id: 'ALUPEC_PHON_IMPOSSIBLE',
  name: 'Impossible phoneme combination',
  category: 'phonology',
  severity: 'error',
  message: 'Impossible phoneme combination in ALUPEC',
  validate(text: string): RuleMatch[] {
    const matches: RuleMatch[] = [];
    let match: RegExpExecArray | null;

    // Reset regex state
    impossiblePattern.lastIndex = 0;

    while ((match = impossiblePattern.exec(text)) !== null) {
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
