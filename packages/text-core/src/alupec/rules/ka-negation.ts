/**
 * ka Negation Rules
 *
 * Validates Kriolu negation patterns:
 * 1. NPIs (ningen, nada, nunka, ninhun) require ka in the same sentence
 * 2. ka should precede a verb or TMA marker, not a noun/adjective
 *
 * Note: não/nao → ka is already handled by NAO_RULE in calques.ts.
 */

import type { ALUPECRule, RuleMatch } from "../types.js";
import { getVerbSet, getNonVerbSet } from "../wordlist.js";
import { unicodeWord } from "../regex-utils.js";

const KA_TEST_PATTERN = new RegExp(unicodeWord("ka"), "iu");
const KA_PATTERN = new RegExp(unicodeWord("ka"), "giu");

/** TMA markers that can follow ka */
const TMA_MARKERS = new Set(["ta", "sta", "sa", "ba", "al", "a", "dja"]);

/** Negative polarity items that require ka (strict negative concord) */
const NPI_WORDS = ["ningen", "nada", "nunka", "ninhun"] as const;

const NPI_PATTERNS: readonly RegExp[] = NPI_WORDS.map(
  (w) => new RegExp(unicodeWord(w), "giu")
);

/** Split text into sentence segments with absolute start offsets. */
function splitSentences(text: string): Array<{ text: string; start: number }> {
  const sentences: Array<{ text: string; start: number }> = [];
  const pattern = /[^.!?]+[.!?]*/g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    const trimmed = match[0].trim();
    if (trimmed) {
      const leadingSpaces = match[0].length - match[0].trimStart().length;
      sentences.push({
        text: trimmed,
        start: match.index + leadingSpaces,
      });
    }
  }

  return sentences;
}

function nextWord(text: string, afterPos: number): string | null {
  const rest = text.slice(afterPos);
  const m = rest.match(/^\s+([a-záéíóúàèìòùâêîôû']+)/i);
  return m ? m[1]!.toLowerCase() : null;
}

// ── Rule A: NPI Negative Concord ─────────────────────────────────

function validateNpiConcord(text: string): RuleMatch[] {
  const matches: RuleMatch[] = [];

  for (const sentence of splitSentences(text)) {
    if (KA_TEST_PATTERN.test(sentence.text)) continue;

    for (const pattern of NPI_PATTERNS) {
      for (const m of sentence.text.matchAll(pattern)) {
        if (m.index === undefined) continue;
        const absStart = sentence.start + m.index;
        matches.push({
          start: absStart,
          end: absStart + m[0].length,
          found: m[0],
        });
      }
    }
  }

  return matches;
}

export const NPI_CONCORD_RULE: ALUPECRule = {
  id: "ALUPEC_NEGATION_NPI",
  name: "NPI requires ka",
  category: "negation",
  severity: "error",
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

  for (const m of text.matchAll(KA_PATTERN)) {
    if (m.index === undefined) continue;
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
  id: "ALUPEC_NEGATION_KA_POS",
  name: "ka should precede verb",
  category: "negation",
  severity: "warning",
  message:
    "The negation marker 'ka' should be followed by a verb or TMA marker, not a noun or adjective.",
  validate: validateKaPosition,
};

export const NEGATION_RULES: ALUPECRule[] = [
  NPI_CONCORD_RULE,
  KA_POSITION_RULE,
];
