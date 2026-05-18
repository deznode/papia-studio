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
import { getVerbSet } from "../wordlist.js";

/**
 * TMA marker type: progressive aspect markers
 *
 * Research-corrected values (2026-02-02):
 * - Sotavento (Badiu): sa ta, sata, ata, sta ta, sta, sa, ta
 * - Barlavento (Sanpadjudu): sata, tita, ta
 * - Note: 'ta' marks BOTH habitual AND progressive (modern research)
 *
 * FR-002 (spec 042): "sta na" was removed from the marker set entirely.
 * The locative `sta na <noun>` ("is at/in <place>") shares orthography
 * with the rare progressive `sta na <verb>` (mostly Barlavento). Spelling
 * alone cannot disambiguate them, so we demote the whole multi-word marker.
 */
type TMAMarker =
  | "sta ta"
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
  sotavento: ["sta ta", "sa ta", "sata", "sta", "ata", "sa", "ta"],
  // Barlavento uses different forms
  barlavento: ["sata", "tita", "ta"],
  // General includes all markers from both dialects
  general: ["sta ta", "sa ta", "sata", "tita", "sta", "ata", "sa", "ta"],
};

const MIN_OCCURRENCES = 2;
const CONFIDENCE_THRESHOLD = 0.7;

const ALL_MARKERS: readonly TMAMarker[] = [
  "sta ta",
  "sa ta",
  "sata",
  "tita",
  "sta",
  "ata",
  "sa",
  "ta",
];

/**
 * FR-002 seed list — stative adjectives that frequently follow `sta`/`ta`
 * in copular/statal contexts (not progressive aspect). Expansion is a
 * 0.3.0 task with native-speaker review; this list is conservative.
 */
const STATIVE_ADJECTIVES: ReadonlySet<string> = new Set([
  "kenti",
  "bon",
  "koretu",
  "frésku",
  "karu",
  "barátu",
  "prontu",
  "serteza",
  "klaru",
  "siguru",
]);

/**
 * Markers that need the FR-002/FR-003 follow-token disambiguation pass.
 * The remaining markers (`sa`, `sa ta`, `sta ta`, `ata`) are more reliably
 * aspect markers and don't need the filter.
 */
const DISAMBIGUATED_MARKERS: ReadonlySet<TMAMarker> = new Set([
  "sta",
  "ta",
  "sata",
  "tita",
]);

type NextTokenKind = "adj" | "loc-na" | "punct" | "verb" | "unknown";

// Bounded lookahead window: we only need to identify the immediately-following
// token, so slicing a small fixed tail avoids O(document-size) substring
// allocation per call when running on large markdown files.
const NEXT_TOKEN_LOOKAHEAD = 128;
const PUNCT_AT_START = /^\s*([.!?,])/;
const WORD_AT_START = /^\s+([\p{L}\p{M}][\p{L}\p{M}\p{N}'-]*)/u;

/**
 * Inspect the token immediately following position `afterPos` (assumed to be
 * the end offset of a TMA marker). Returns a classification that
 * `collectTMAMarkers` uses to drop false-positive aspect-marker matches.
 *
 * - `"adj"`: the next word is in `STATIVE_ADJECTIVES` (e.g. `sta kenti`)
 * - `"loc-na"`: the next word is `na` AND the word after `na` is not a
 *   known verb — i.e. `sta na <noun>` locative ("is at/in <place>")
 * - `"punct"`: sentence-final punctuation (`!`, `.`, `?`, `,`) — bare `sta`
 *   or `ta` at end of clause is not progressive aspect
 * - `"verb"`: the next word is in the project verb set — real aspect marker
 * - `"unknown"`: no classification (returned conservatively for unrecognized
 *   tokens; the filter preserves these so we never drop a real progressive)
 */
function nextToken(
  text: string,
  afterPos: number
): { word: string; type: NextTokenKind } {
  const rest = text.slice(afterPos, afterPos + NEXT_TOKEN_LOOKAHEAD);
  const punctMatch = rest.match(PUNCT_AT_START);
  if (punctMatch) return { word: punctMatch[1]!, type: "punct" };

  const wordMatch = rest.match(WORD_AT_START);
  if (!wordMatch) return { word: "", type: "unknown" };

  const word = wordMatch[1]!.toLowerCase();

  if (STATIVE_ADJECTIVES.has(word)) return { word, type: "adj" };

  const verbs = getVerbSet();
  if (verbs.has(word)) return { word, type: "verb" };

  if (word === "na") {
    // Locative `na` vs progressive marker `na`: look ahead one more token.
    // If the next token is not a known verb, treat as locative.
    const afterNa = afterPos + wordMatch[0].length;
    const restAfterNa = text.slice(afterNa, afterNa + NEXT_TOKEN_LOOKAHEAD);
    const secondMatch = restAfterNa.match(WORD_AT_START);
    if (!secondMatch) {
      // End-of-string after `na` — treat as locative-leaning unknown.
      return { word, type: "loc-na" };
    }
    const secondWord = secondMatch[1]!.toLowerCase();
    if (verbs.has(secondWord)) return { word, type: "verb" };
    return { word, type: "loc-na" };
  }

  return { word, type: "unknown" };
}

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

  // FR-002 / FR-003: drop occurrences of `sta`, `ta`, `sata`, `tita` whose
  // following token is a stative adjective, locative `na`, or sentence-final
  // punctuation. The remaining markers (`sa`, `sa ta`, `sta ta`, `ata`) are
  // more reliably aspect markers and skip this pass entirely.
  for (const marker of markers) {
    if (!DISAMBIGUATED_MARKERS.has(marker)) continue;
    const filtered = occurrences.get(marker)!.filter((pos) => {
      const kind = nextToken(text, pos.index + pos.length).type;
      return kind !== "adj" && kind !== "loc-na" && kind !== "punct";
    });
    occurrences.set(marker, filtered);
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
        // FR-001: TMA is lint-only. Do NOT set `expected` here — `papia fix`
        // must be a no-op for TMA diagnostics until disambiguation matures
        // (see FR-002/FR-003 and the 2026-05 field retrospective).
        matches.push({
          start: pos.index,
          end: pos.index + pos.length,
          found: text.slice(pos.index, pos.index + pos.length),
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
