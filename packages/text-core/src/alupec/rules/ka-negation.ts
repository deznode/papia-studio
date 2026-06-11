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

/**
 * Negative polarity items split by syntactic category (spec 053).
 *
 * `STRICT_NPI` are negative *indefinite arguments* — they require strict
 * negative concord with preverbal `ka` (incl. preverbal subjects:
 * `Nada ka ta kontise`). This requirement is preserved (FR-004 invariant).
 *
 * `ADVERB_NPI` (`nunka`, "never") is a negative *adverb*. Concord with `ka`
 * is dialectally variable and frequently absent in imperatives, elliptical
 * contrasts, and the literary preverbal norm, so it gets softer handling
 * (FR-003 / Classes B + D).
 */
const STRICT_NPI = ["ningen", "nada", "ninhun"] as const;
const ADVERB_NPI = ["nunka"] as const;

/**
 * Severity for preverbal `nunka` + finite clause without `ka` (Class D / OQ-2).
 * Resolved to `warning` at spec-approval time (soft surface over silence, per
 * FR-008 precedent). This single constant is the OQ-2 reversibility knob — flip
 * it to `error` to restore strict adverb concord without touching the logic.
 */
const ADVERB_NPI_SEVERITY = "warning" as const;

type NpiCategory = "strict" | "adverb";

interface NpiEntry {
  pattern: RegExp;
  category: NpiCategory;
}

const NPI_ENTRIES: readonly NpiEntry[] = [
  ...STRICT_NPI.map((w) => ({
    pattern: new RegExp(unicodeWord(w), "giu"),
    category: "strict" as const,
  })),
  ...ADVERB_NPI.map((w) => ({
    pattern: new RegExp(unicodeWord(w), "giu"),
    category: "adverb" as const,
  })),
];

/** Matches a `sen`/`sem` negative licenser token (FR-001, Class A). */
const SEN_SEM_PATTERN = new RegExp(
  `${unicodeWord("sen")}|${unicodeWord("sem")}`,
  "giu"
);

/**
 * Clause boundaries within a sentence (splitSentences only breaks on .!?).
 * Single source for every "same clause" check below: `classifyNunka` scans it
 * directly, and the licenser-gap test derives `LICENSER_GAP_PATTERN` from it so
 * the two boundary notions can never drift.
 */
const CLAUSE_BOUNDARY_SOURCE = "[,;:—–]|--";
const CLAUSE_BOUNDARY_PATTERN = new RegExp(CLAUSE_BOUNDARY_SOURCE, "g");

/**
 * FR-001/OQ-1 licenser gap: a clause boundary OR a closed code-call `)`. The
 * `)` keeps `…sem list(), nada …` flagging (the `sem` binds `list()`, not the
 * NPI); the rest is `CLAUSE_BOUNDARY_SOURCE` verbatim. Non-global → stateless
 * `.test()`.
 */
const LICENSER_GAP_PATTERN = new RegExp(`[)]|${CLAUSE_BOUNDARY_SOURCE}`);

/**
 * FR-002 (Class C): true iff the offset sits inside a parenthetical group
 * `( … )` — i.e. an unclosed `(` precedes it and a `)` closes after it. This
 * catches apposition/gloss lists like `(vazi, zeru, nada)` WITHOUT suppressing
 * `…list(), nada …` (where the nearest preceding paren is a `)` that closes
 * before the NPI). Deliberately NOT the FR-006 bare `(`/`,` lookback.
 */
function isParentheticallyEnclosed(text: string, idx: number): boolean {
  for (let i = idx - 1; i >= 0; i--) {
    const c = text[i];
    if (c === ")") return false; // a group closed before the NPI → not enclosed
    if (c === "(") {
      // An open group precedes; confirm it also closes after the NPI.
      for (let j = idx; j < text.length; j++) {
        if (text[j] === ")") return true;
        if (text[j] === "(") break; // a new group opens first → ambiguous
      }
      return false;
    }
  }
  return false;
}

/**
 * FR-001 (Class A, OQ-1): true iff a `sen`/`sem` licenser precedes the NPI in
 * the same clause. OQ-1 refinement: a licenser separated from the NPI by a
 * closed code-call `)` or a clause boundary `,` does NOT license it — this is
 * what keeps `…sem list(), nada …` flagging (the `sem` binds `list()`, not
 * `nada`). Validated against all 4 Class-A corpus lines + the FR-002 guard.
 */
function hasSenSemLicenserBefore(sentence: string, npiIdx: number): boolean {
  const before = sentence.slice(0, npiIdx);
  let lastEnd = -1;
  for (const m of before.matchAll(SEN_SEM_PATTERN)) {
    if (m.index !== undefined) lastEnd = m.index + m[0].length;
  }
  if (lastEnd < 0) return false;
  const gap = sentence.slice(lastEnd, npiIdx);
  // Disqualify a licenser separated from the NPI by a clause boundary or a
  // closed code-call `)` — `LICENSER_GAP_PATTERN` is derived from
  // `CLAUSE_BOUNDARY_SOURCE`, so a `sem` can't license an NPI across `:`/`;`/
  // `—`/`–`/`--`/`,`.
  return !LICENSER_GAP_PATTERN.test(gap);
}

/**
 * FR-003 (Classes B + D): categorize a `nunka` occurrence.
 * - `exempt` — clause-initial `nunka` (imperative head `Nunka skexi`, or a
 *   post-boundary elliptical contrast `senpri X, nunka Y`): no finite clause
 *   for concord to attach to.
 * - `soft` — mid-clause preverbal `nunka` with a subject/conjunction before it
 *   (`bo nunka …`, `ma nunka txiga`): the Class-D surface, severity
 *   `ADVERB_NPI_SEVERITY`.
 */
function classifyNunka(sentence: string, idx: number): "exempt" | "soft" {
  const before = sentence.slice(0, idx);
  let segStart = 0;
  let bm: RegExpExecArray | null;
  CLAUSE_BOUNDARY_PATTERN.lastIndex = 0;
  while ((bm = CLAUSE_BOUNDARY_PATTERN.exec(before)) !== null) {
    segStart = bm.index + bm[0].length;
  }
  const lead = sentence.slice(segStart, idx).trim();
  return lead === "" ? "exempt" : "soft";
}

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
    const hasKa = KA_TEST_PATTERN.test(sentence.text);
    // FR-002 enclosure can only matter when the sentence has a `(`; skip the
    // per-NPI char-walk entirely in the common paren-free case.
    const hasParen = sentence.text.includes("(");

    for (const { pattern, category } of NPI_ENTRIES) {
      for (const m of sentence.text.matchAll(pattern)) {
        if (m.index === undefined) continue;
        const absStart = sentence.start + m.index;
        // Document-scope rules must self-filter masked offsets (see RuleScope
        // docs in types.ts) — the linter pipeline only post-filters
        // region-scope (pattern-based) rules. Without this, NPIs inside fenced
        // code blocks / inline code falsely trip the concord requirement.
        if (ctx.skipMask[absStart]) continue;
        const found = m[0];

        // FR-002 (Class C): an NPI enclosed in a parenthetical apposition list
        // is a noun gloss, not a verbal NPI — never flag it.
        if (hasParen && isParentheticallyEnclosed(sentence.text, m.index))
          continue;

        // FR-008: emphatic uppercase style (≥ 2 chars, fully uppercase) is an
        // intentional style choice rather than a missed concord. Surfaced as a
        // `warning` with a `data` hint; orthogonal to the category branches
        // below (uppercase `NUNKA` keeps the emphatic hint while also being a
        // soft adverbial warning).
        const emphatic =
          found.length >= 2 &&
          found === found.toUpperCase() &&
          /[A-ZÀ-ÖØ-Þ]/.test(found);

        if (category === "adverb") {
          // FR-003 (Classes B + D): nunka is a negative adverb.
          const verdict = classifyNunka(sentence.text, m.index);
          if (verdict === "exempt") continue;
          // verdict === "soft": preverbal nunka + finite clause. `ka` still
          // satisfies concord; otherwise surface at ADVERB_NPI_SEVERITY.
          if (hasKa) continue;
          matches.push({
            start: absStart,
            end: absStart + found.length,
            found,
            severity: ADVERB_NPI_SEVERITY,
            ...(emphatic ? { data: { emphatic_uppercase: true } } : {}),
          });
          continue;
        }

        // STRICT_NPI: negative argument — concord with `ka` required.
        if (hasKa) continue;
        // FR-001 (Class A): a preceding `sen`/`sem` licenses the NPI.
        if (hasSenSemLicenserBefore(sentence.text, m.index)) continue;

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
