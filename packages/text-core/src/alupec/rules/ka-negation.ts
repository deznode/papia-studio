/**
 * ka Negation Rules
 *
 * Validates Kriolu negation patterns:
 * 1. NPIs (ningen, nada, nunka, ninhun) require ka in the same sentence
 * 2. ka should precede a verb or TMA marker, not a noun/adjective
 *
 * Note: não/nao → ka is already handled by NAO_RULE in calques.ts.
 */

import type { ALUPECRule, RuleMatch } from '../types';
import { getVerbSet, getNonVerbSet } from '../wordlist';

/** TMA markers that can follow ka */
const TMA_MARKERS = new Set(['ta', 'sta', 'sa', 'ba', 'al', 'a', 'dja']);

/** Negative polarity items that require ka (strict negative concord) */
const NPI_WORDS = ['ningen', 'nada', 'nunka', 'ninhun'];

/**
 * Split text into sentence segments.
 * Returns each segment with its absolute start offset.
 */
function splitSentences(text: string): Array<{ text: string; start: number }> {
  const sentences: Array<{ text: string; start: number }> = [];
  // Match sentences ending with punctuation
  const pattern = /[^.!?]+[.!?]*/g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    const trimmed = match[0].trim();
    if (trimmed) {
      // Find the actual start (skip leading whitespace in the match)
      const leadingSpaces = match[0].length - match[0].trimStart().length;
      sentences.push({
        text: trimmed,
        start: match.index + leadingSpaces,
      });
    }
  }

  return sentences;
}

/**
 * Extract the next word after a given position in text.
 */
function nextWord(text: string, afterPos: number): string | null {
  const rest = text.slice(afterPos);
  const m = rest.match(/^\s+([a-záéíóúàèìòùâêîôû']+)/i);
  return m ? m[1].toLowerCase() : null;
}

// ── Rule A: NPI Negative Concord ─────────────────────────────────

/**
 * Flag NPIs that appear in a sentence without ka.
 */
function validateNpiConcord(text: string): RuleMatch[] {
  const matches: RuleMatch[] = [];
  const sentences = splitSentences(text);

  for (const sentence of sentences) {
    const hasKa = /\bka\b/i.test(sentence.text);

    for (const npi of NPI_WORDS) {
      const nPattern = new RegExp(`\\b${npi}\\b`, 'gi');
      let m: RegExpExecArray | null;

      while ((m = nPattern.exec(sentence.text)) !== null) {
        if (!hasKa) {
          const absStart = sentence.start + m.index;
          matches.push({
            start: absStart,
            end: absStart + m[0].length,
            found: m[0],
          });
        }
      }
    }
  }

  return matches;
}

export const NPI_CONCORD_RULE: ALUPECRule = {
  id: 'ALUPEC_NEGATION_NPI',
  name: 'NPI requires ka',
  category: 'negation',
  severity: 'error',
  message:
    "Negative polarity items (ningen, nada, nunka, ninhun) require the negation marker 'ka' in the same sentence.",
  validate: validateNpiConcord,
};

// ── Rule B: ka Position Validation ───────────────────────────────

/**
 * Flag ka when followed by a known non-verb.
 * Conservative: skips unknown words.
 */
function validateKaPosition(text: string): RuleMatch[] {
  const matches: RuleMatch[] = [];
  const verbs = getVerbSet();
  const nonVerbs = getNonVerbSet();

  const kaPattern = /\bka\b/gi;
  let m: RegExpExecArray | null;

  while ((m = kaPattern.exec(text)) !== null) {
    const word = nextWord(text, m.index + m[0].length);
    if (!word) continue;

    // Valid: ka + TMA marker
    if (TMA_MARKERS.has(word)) continue;

    // Valid: ka + known verb
    if (verbs.has(word)) continue;

    // High confidence invalid: ka + known non-verb
    if (nonVerbs.has(word)) {
      matches.push({
        start: m.index,
        end: m.index + m[0].length,
        found: m[0],
      });
    }

    // Unknown word: skip (conservative)
  }

  return matches;
}

export const KA_POSITION_RULE: ALUPECRule = {
  id: 'ALUPEC_NEGATION_KA_POS',
  name: 'ka should precede verb',
  category: 'negation',
  severity: 'warning',
  message:
    "The negation marker 'ka' should be followed by a verb or TMA marker, not a noun or adjective.",
  validate: validateKaPosition,
};

// ── Exports ──────────────────────────────────────────────────────

/** All negation rules */
export const NEGATION_RULES: ALUPECRule[] = [
  NPI_CONCORD_RULE,
  KA_POSITION_RULE,
];
