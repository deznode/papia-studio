/**
 * TMA Consistency Rule
 *
 * Detects when a document mixes dialectal progressive markers (ta/sta/sa).
 * Collects markers, determines the dominant one, and flags non-dominant
 * markers when confidence >= threshold and total >= minimum.
 * Matches sta before ta to avoid double-counting.
 */

import type { ALUPECRule, RuleContext, RuleMatch } from "../types.js";
import { unicodeWord } from "../regex-utils.js";

/**
 * TMA marker type: progressive aspect markers
 *
 * Research-corrected values (2026-02-02):
 * - Sotavento (Badiu): sa ta, sata, ata, sta ta, sta na, sta, sa, ta
 * - Barlavento (Sanpadjudu): sata, tita, ta
 * - Note: 'ta' marks BOTH habitual AND progressive (modern research)
 */
type TMAMarker =
  | "sta ta"
  | "sta na"
  | "sa ta"
  | "sata"
  | "tita"
  | "sta"
  | "ata"
  | "sa"
  | "ta";

/**
 * Dialect-specific marker sets, ordered by length (longest first)
 * to ensure correct matching with the claimed-position algorithm.
 */
const DIALECT_MARKERS: Record<string, readonly TMAMarker[]> = {
  // Sotavento markers include multi-word forms
  sotavento: ["sta ta", "sta na", "sa ta", "sata", "sta", "ata", "sa", "ta"],
  // Barlavento uses different forms
  barlavento: ["sata", "tita", "ta"],
  // General includes all markers from both dialects
  general: [
    "sta ta",
    "sta na",
    "sa ta",
    "sata",
    "tita",
    "sta",
    "ata",
    "sa",
    "ta",
  ],
};

const MIN_OCCURRENCES = 2;
const CONFIDENCE_THRESHOLD = 0.7;

const ALL_MARKERS: readonly TMAMarker[] = [
  "sta ta",
  "sta na",
  "sa ta",
  "sata",
  "tita",
  "sta",
  "ata",
  "sa",
  "ta",
];

// Multi-word markers ("sta ta") match across any whitespace run.
const MARKER_PATTERNS: Record<TMAMarker, RegExp> = Object.fromEntries(
  ALL_MARKERS.map((m) => [
    m,
    new RegExp(unicodeWord(m.replace(/ /g, "\\s+")), "giu"),
  ])
) as Record<TMAMarker, RegExp>;

function collectTMAMarkers(
  text: string,
  markers: readonly TMAMarker[] = DIALECT_MARKERS.general!
): Map<TMAMarker, Array<{ index: number; length: number }>> {
  const occurrences = new Map<
    TMAMarker,
    Array<{ index: number; length: number }>
  >();
  for (const m of markers) {
    occurrences.set(m, []);
  }

  // Track positions already claimed by a longer marker
  const claimed = new Set<number>();

  for (const marker of markers) {
    for (const match of text.matchAll(MARKER_PATTERNS[marker])) {
      if (match.index === undefined) continue;
      if (claimed.has(match.index)) continue;
      const matchLength = match[0].length;
      occurrences
        .get(marker)!
        .push({ index: match.index, length: matchLength });
      // Claim all character positions so shorter markers won't rematch
      for (let i = match.index; i < match.index + matchLength; i++) {
        claimed.add(i);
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

  if (total < MIN_OCCURRENCES || !dominant) {
    return null;
  }

  const confidence = maxCount / total;
  return confidence >= CONFIDENCE_THRESHOLD
    ? { marker: dominant, confidence }
    : null;
}

function validateTMAConsistency(text: string, ctx: RuleContext): RuleMatch[] {
  const dialect = ctx.dialect;
  const markers =
    (dialect && DIALECT_MARKERS[dialect]) || DIALECT_MARKERS.general;
  const occurrences = collectTMAMarkers(text, markers);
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
  id: "ALUPEC_TMA_INCONSISTENT",
  name: "TMA Marker Consistency",
  category: "tma",
  severity: "warning",
  message:
    "Inconsistent TMA marker usage. Consider using the same progressive marker throughout the document.",
  validate: validateTMAConsistency,
};

export const TMA_RULES: ALUPECRule[] = [TMA_CONSISTENCY_RULE];
