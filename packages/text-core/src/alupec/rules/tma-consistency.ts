/**
 * TMA Consistency Rule
 *
 * Detects when a document mixes dialectal progressive markers (ta/sta/sa).
 * Collects markers, determines the dominant one, and flags non-dominant
 * markers when confidence >= threshold and total >= minimum.
 * Matches sta before ta to avoid double-counting.
 */

import type { ALUPECRule, RuleMatch } from '../types';

/** Ordered by specificity: sta before ta to avoid double-counting */
const TMA_MARKERS = ['sta', 'sa', 'ta'] as const;
type TMAMarker = (typeof TMA_MARKERS)[number];

const MIN_OCCURRENCES = 3;
const CONFIDENCE_THRESHOLD = 0.7;

function collectTMAMarkers(
  text: string
): Map<TMAMarker, Array<{ index: number; length: number }>> {
  const occurrences = new Map<TMAMarker, Array<{ index: number; length: number }>>();
  for (const m of TMA_MARKERS) {
    occurrences.set(m, []);
  }

  // Track positions already claimed by a longer marker
  const claimed = new Set<number>();

  for (const marker of TMA_MARKERS) {
    const pattern = new RegExp(`\\b${marker}\\b`, 'gi');
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text)) !== null) {
      if (!claimed.has(match.index)) {
        occurrences.get(marker)!.push({ index: match.index, length: marker.length });
        // Claim all character positions so shorter markers won't rematch
        for (let i = match.index; i < match.index + marker.length; i++) {
          claimed.add(i);
        }
      }
    }
  }

  return occurrences;
}

function determineDominant(
  occurrences: Map<TMAMarker, Array<{ index: number; length: number }>>
): { marker: TMAMarker; confidence: number } | null {
  let total = 0;
  let maxCount = 0;
  let dominant: TMAMarker | null = null;

  for (const [marker, positions] of occurrences) {
    const count = positions.length;
    total += count;
    if (count > maxCount) {
      maxCount = count;
      dominant = marker;
    }
  }

  if (total < MIN_OCCURRENCES || dominant === null) {
    return null;
  }

  const confidence = maxCount / total;
  if (confidence < CONFIDENCE_THRESHOLD) {
    return null;
  }

  return { marker: dominant, confidence };
}

function validateTMAConsistency(text: string): RuleMatch[] {
  const occurrences = collectTMAMarkers(text);
  const dominant = determineDominant(occurrences);

  if (!dominant) {
    return [];
  }

  const matches: RuleMatch[] = [];

  for (const [marker, positions] of occurrences) {
    if (marker !== dominant.marker) {
      for (const pos of positions) {
        matches.push({
          start: pos.index,
          end: pos.index + pos.length,
          found: text.slice(pos.index, pos.index + pos.length),
          expected: dominant.marker,
        });
      }
    }
  }

  return matches;
}

export const TMA_CONSISTENCY_RULE: ALUPECRule = {
  id: 'ALUPEC_TMA_INCONSISTENT',
  name: 'TMA Marker Consistency',
  category: 'tma',
  severity: 'warning',
  message:
    'Inconsistent TMA marker usage. Consider using the same progressive marker throughout the document.',
  validate: validateTMAConsistency,
};

export const TMA_RULES: ALUPECRule[] = [TMA_CONSISTENCY_RULE];
