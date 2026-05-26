/**
 * ka Negation Rules
 *
 * Validates Kriolu negation patterns:
 * 1. NPIs (ningen, nada, nunka, ninhun) require ka in the same sentence
 * 2. ka should precede a verb or TMA marker, not a noun/adjective
 *
 * Note: não/nao → ka is already handled by NAO_RULE in calques.ts.
 */

import type { ALUPECRule, RuleContext, RuleMatch } from "../types.js";
import { getVerbSet, getNonVerbSet } from "../wordlist.js";
import { unicodeWord, UNICODE_WORD_AFTER } from "../regex-utils.js";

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

function validateNpiConcord(text: string, ctx: RuleContext): RuleMatch[] {
  const matches: RuleMatch[] = [];

  for (const sentence of splitSentences(text)) {
    if (KA_TEST_PATTERN.test(sentence.text)) continue;

    for (const pattern of NPI_PATTERNS) {
      for (const m of sentence.text.matchAll(pattern)) {
        if (m.index === undefined) continue;
        const absStart = sentence.start + m.index;
        // Document-scope rules must self-filter masked offsets (see RuleScope
        // docs in types.ts) — the linter pipeline only post-filters
        // region-scope (pattern-based) rules. Without this, NPIs inside fenced
        // code blocks / inline code falsely trip the concord requirement.
        if (ctx.skipMask[absStart]) continue;
        const found = m[0];

        // FR-008: emphatic uppercase style (≥ 2 chars, fully uppercase) is
        // an intentional style choice rather than a missed concord. Downgrade
        // the per-match severity to `warning` and surface the hint via data.
        const emphatic =
          found.length >= 2 &&
          found === found.toUpperCase() &&
          /[A-ZÀ-ÖØ-Þ]/.test(found);

        matches.push({
          start: absStart,
          end: absStart + found.length,
          found,
          ...(emphatic
            ? {
                severity: "warning" as const,
                data: { emphatic_uppercase: true },
              }
            : {}),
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
  scope: "document",
  message:
    "Negative polarity items (ningen, nada, nunka, ninhun) require the negation marker 'ka' in the same sentence.",
  validate: validateNpiConcord,
};

// ── Rule B: ka Position Validation ───────────────────────────────

/**
 * Flag ka when followed by a known non-verb.
 * Conservative: skips unknown words.
 */
function validateKaPosition(text: string, ctx: RuleContext): RuleMatch[] {
  const matches: RuleMatch[] = [];
  const verbs = getVerbSet();
  const nonVerbs = getNonVerbSet();

  for (const m of text.matchAll(KA_PATTERN)) {
    if (m.index === undefined) continue;

    // Document-scope rule: self-filter masked offsets so `ka` inside fenced
    // code / inline code isn't position-checked (see validateNpiConcord).
    if (ctx.skipMask[m.index]) continue;

    // FR-006: parenthetical / elliptical contrastive shorthand carve-out.
    // Walk back past whitespace to find the preceding non-whitespace char;
    // if it's `(` or `,`, treat as contrastive and skip.
    let lookback = m.index - 1;
    while (lookback >= 0 && /\s/.test(text[lookback]!)) lookback--;
    if (lookback >= 0 && (text[lookback] === "(" || text[lookback] === ",")) {
      continue;
    }

    // FR-006: `ka na <digit>` carve-out — contrastive shorthand
    // ("not in 1", "negation-marker case 1"). Skip even when no
    // preceding `(` or `,` is present.
    const afterKa = text.slice(m.index + m[0].length);
    if (/^\s+na\s+\d/.test(afterKa)) continue;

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
  scope: "document",
  message:
    "The negation marker 'ka' should be followed by a verb or TMA marker, not a noun or adjective.",
  validate: validateKaPosition,
};

// ── Rule C: NAU Crossover (FR-005) ────────────────────────────────────

const NAU_PATTERN = new RegExp(unicodeWord("nau"), "giu");

/**
 * Multi-word TMA forms that follow `nau` in Barlavento negation. Order
 * matters: longest first so the lookahead matches the multi-word forms
 * before the bare single-word ones.
 */
const NAU_TMA_FOLLOWERS: readonly string[] = [
  "sta na",
  "sa ta",
  "sta ta",
  "sta",
  "sa",
  "ta",
];

/**
 * Build a single regex that matches any of the TMA followers preceded by a
 * whitespace run, used as a lookahead from the position just after `nau`.
 */
const NAU_FOLLOWER_PATTERN = new RegExp(
  `^\\s+(${NAU_TMA_FOLLOWERS.map((f) => f.replace(/ /g, "\\s+")).join(
    "|"
  )})${UNICODE_WORD_AFTER}`,
  "iu"
);

function validateNauCrossover(text: string, ctx: RuleContext): RuleMatch[] {
  // FR-005 is Sotavento-only guidance: `nau` is the Barlavento negation,
  // so suppress the warning when the project is explicitly Barlavento.
  if (ctx.dialect === "barlavento") return [];

  const matches: RuleMatch[] = [];
  for (const m of text.matchAll(NAU_PATTERN)) {
    if (m.index === undefined) continue;
    // Document-scope rules must self-filter masked offsets (see RuleScope docs
    // in types.ts) — the linter pipeline only post-filters region-scope rules.
    if (ctx.skipMask[m.index]) continue;
    const after = text.slice(m.index + m[0].length);
    if (!NAU_FOLLOWER_PATTERN.test(after)) continue;
    matches.push({
      start: m.index,
      end: m.index + m[0].length,
      found: m[0],
    });
  }
  return matches;
}

export const NAU_CROSSOVER_RULE: ALUPECRule = {
  id: "ALUPEC_NEGATION_NAU_CROSSOVER",
  name: "nau + TMA is a Barlavento crossover",
  category: "negation",
  severity: "warning",
  scope: "document",
  message:
    '"nau" + TMA is a Barlavento pattern. Use "ka" for Sotavento negation.',
  validate: validateNauCrossover,
};

export const NEGATION_RULES: ALUPECRule[] = [
  NPI_CONCORD_RULE,
  KA_POSITION_RULE,
  NAU_CROSSOVER_RULE,
];
