/**
 * Function Word Rules
 *
 * Detects Portuguese-influenced contractions and alternative spellings
 * for common function words. These have preferred ALUPEC forms.
 *
 * The "and" conjunction is intentionally NOT autofixed — see
 * `docs/adr/0013-alupec-and-conjunction-design.md` for the linguistic
 * rationale (ku/y/i/e all map to "and" in different syntactic contexts).
 */

import type { ALUPECRule, RuleMatch } from '../types.js';

// Apostrophe-bearing patterns (n', k', d', p') can't rely on `\b` because `'`
// is not a word character — `\b` would treat the apostrophe itself as the
// boundary. The lookbehind/lookahead checks below explicitly enumerate the
// surrounding contexts (start/end, whitespace, ASCII punctuation).

/**
 * Rule: pra/p' → pa
 *
 * Portuguese "para" contracted as "pra" or "p'" should be
 * Kriolu "pa" (for/to preposition).
 */
export const PRA_RULE: ALUPECRule = {
  id: 'ALUPEC_FUNC_PRA',
  name: "Prefer pa over pra/p'",
  category: 'function-word',
  severity: 'warning',
  message: "Use 'pa' instead of 'pra' or 'p'' for 'for/to' in Kriolu",
  pattern: /(?<=^|\s|[.,!?:;])(pra|p')(?=\s|$|[.,!?:;])/gi,
};

/**
 * Rule: n' → na
 *
 * Contracted "n'" should be written as "na" (in the).
 */
export const N_APOSTROPHE_RULE: ALUPECRule = {
  id: 'ALUPEC_FUNC_N_APOSTROPHE',
  name: "Prefer na over n'",
  category: 'function-word',
  severity: 'warning',
  message: "Use 'na' instead of 'n'' for 'in the' in Kriolu",
  pattern: /(?<=^|\s|[.,!?:;])n'(?=\s|$|[.,!?:;])/gi,
};

/**
 * Rule: k'/co → ku
 *
 * Contracted "k'" or Portuguese-influenced "co" should be
 * Kriolu "ku" (with).
 */
export const K_APOSTROPHE_RULE: ALUPECRule = {
  id: 'ALUPEC_FUNC_K_APOSTROPHE',
  name: "Prefer ku over k'/co",
  category: 'function-word',
  severity: 'warning',
  message: "Use 'ku' instead of 'k'' or 'co' for 'with' in Kriolu",
  pattern: /(?<=^|\s|[.,!?:;])(k'|co)(?=\s|$|[.,!?:;])/gi,
};

/**
 * Rule: d' → di
 *
 * Contracted "d'" should be written as "di" (of).
 */
export const D_APOSTROPHE_RULE: ALUPECRule = {
  id: 'ALUPEC_FUNC_D_APOSTROPHE',
  name: "Prefer di over d'",
  category: 'function-word',
  severity: 'warning',
  message: "Use 'di' instead of 'd'' for 'of' in Kriolu",
  pattern: /(?<=^|\s|[.,!?:;])d'(?=\s|$|[.,!?:;])/gi,
};

// ---------------------------------------------------------------------------
// "and" conjunction rules
// ---------------------------------------------------------------------------

const AND_VARIANTS = ['i', 'e', 'y'] as const;
type AndVariant = (typeof AND_VARIANTS)[number];

// Quick reject: when no standalone i/e/y token can exist, skip both the mask
// and tokenizer scans entirely. Most lintable regions land here.
const AND_CANDIDATE_RE = /\b[iIeEyY]\b/;

/**
 * Build a boolean "skip mask" the same length as the input text, where `1`
 * marks positions inside code fences, inline code, MDX frontmatter, JSX
 * expressions, or HTML/JSX tags. Used by the AND conjunction tokenizers so
 * those rules don't flag `i`/`e`/`y` that appear inside such constructs.
 *
 * Heuristic, not an MDX parser — accepted for the purposes of a lint rule.
 */
function buildSkipMask(text: string): Uint8Array {
  const mask = new Uint8Array(text.length);
  const markRange = (start: number, end: number) => {
    const stop = Math.min(end, text.length);
    for (let i = start; i < stop; i++) mask[i] = 1;
  };

  // Leading YAML/MDX frontmatter (only at the very start of the document).
  if (text.startsWith('---\n') || text.startsWith('---\r\n')) {
    const fm = text.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/);
    if (fm) markRange(0, fm[0].length);
  }

  // Fenced code blocks first (eager).
  for (const m of text.matchAll(/```[\s\S]*?```/g)) {
    if (m.index === undefined) continue;
    markRange(m.index, m.index + m[0].length);
  }

  // Inline code spans (single-line). Skip if start already inside a fence.
  for (const m of text.matchAll(/`[^`\n]+`/g)) {
    if (m.index === undefined) continue;
    if (mask[m.index]) continue;
    markRange(m.index, m.index + m[0].length);
  }

  // JSX/MDX expressions: {...} (single-level only — good enough for nudges).
  for (const m of text.matchAll(/\{[^{}]*\}/g)) {
    if (m.index === undefined) continue;
    if (mask[m.index]) continue;
    markRange(m.index, m.index + m[0].length);
  }

  // HTML / JSX tags (open or close): <foo bar=...>, </foo>.
  for (const m of text.matchAll(/<\/?[A-Za-z][^>]*>/g)) {
    if (m.index === undefined) continue;
    if (mask[m.index]) continue;
    markRange(m.index, m.index + m[0].length);
  }

  return mask;
}

interface ConjToken {
  index: number;
  char: AndVariant;
  raw: string;
}

/**
 * Iterate standalone `i`/`e`/`y` tokens (case-insensitive) that are NOT inside
 * a masked region. Skips sentence-initial `I` (English pronoun). The Kriolu
 * copula `É` carries an acute and is naturally excluded by the regex (only
 * ASCII `e` matches).
 */
function findConjunctionTokens(text: string, mask: Uint8Array): ConjToken[] {
  const tokens: ConjToken[] = [];
  for (const m of text.matchAll(/\b([iIeEyY])\b/g)) {
    if (m.index === undefined) continue;
    const idx = m.index;
    if (mask[idx]) continue;
    const raw = m[1]!;
    if (raw === 'I' && isSentenceInitial(text, idx)) continue;
    tokens.push({ index: idx, char: raw.toLowerCase() as AndVariant, raw });
  }
  return tokens;
}

function isSentenceInitial(text: string, index: number): boolean {
  for (let i = index - 1; i >= 0; i--) {
    const c = text[i]!;
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') continue;
    return c === '.' || c === '!' || c === '?';
  }
  return true;
}

/**
 * Rule: AND_CONSISTENCY — flag intra-document inconsistency in the choice of
 * "and" conjunction.
 *
 * Fires when at least two of `{i, e, y}` appear as standalone "and" tokens
 * AND the minority variant has ≥2 occurrences. Tolerates a single typo. No
 * autofix — the right choice is context-dependent.
 *
 * Document-level via `validate` callback; never autofixed.
 */
export const AND_CONSISTENCY_RULE: ALUPECRule = {
  id: 'ALUPEC_FUNC_AND_CONSISTENCY',
  name: "Inconsistent 'and' conjunction in document",
  category: 'function-word',
  severity: 'warning',
  scope: 'document',
  message:
    "Mixed 'and' forms in one document. Pick one of `ku` (NP), `y`, or `i` (clausal) and use it consistently.",
  validate: (text: string): RuleMatch[] => {
    if (!AND_CANDIDATE_RE.test(text)) return [];

    const mask = buildSkipMask(text);
    const counts: Record<AndVariant, number> = { i: 0, e: 0, y: 0 };
    const occurrences = findConjunctionTokens(text, mask);
    for (const tok of occurrences) counts[tok.char]++;

    const variantsPresent = AND_VARIANTS.filter((v) => counts[v] > 0);
    if (variantsPresent.length < 2) return [];

    const maxCount = Math.max(...variantsPresent.map((v) => counts[v]));
    const minorityVariants = new Set(
      variantsPresent.filter((v) => counts[v] < maxCount && counts[v] >= 2)
    );

    if (minorityVariants.size === 0) return [];

    const matches: RuleMatch[] = [];
    for (const tok of occurrences) {
      if (!minorityVariants.has(tok.char)) continue;
      matches.push({
        start: tok.index,
        end: tok.index + tok.raw.length,
        found: tok.raw,
      });
    }
    return matches;
  },
};

/**
 * Check whether the immediate non-whitespace neighbors of a token look like
 * noun phrases. Heuristic: both flanking words start with a capital letter
 * (covering proper nouns like `Pandas i NumPy`). Returns false if either
 * neighbor is missing or starts lowercase.
 */
function isNounPhraseContext(text: string, tokenIndex: number, tokenLen: number): boolean {
  // Previous word: skip whitespace back, then walk back over letters/digits.
  let p = tokenIndex - 1;
  while (p >= 0 && /\s/.test(text[p]!)) p--;
  if (p < 0) return false;
  while (p >= 0 && /[\p{L}\p{M}\d]/u.test(text[p]!)) p--;
  const prevFirst = text[p + 1];
  if (!prevFirst) return false;

  // Next word: skip whitespace forward.
  let n = tokenIndex + tokenLen;
  while (n < text.length && /\s/.test(text[n]!)) n++;
  if (n >= text.length) return false;
  const nextFirst = text[n];
  if (!nextFirst) return false;

  return /^[\p{Lu}]$/u.test(prevFirst) && /^[\p{Lu}]$/u.test(nextFirst);
}

/**
 * Shared pre-flight + mask + tokenization pass used by both spec-strict AND
 * rules. Returns an empty list when no `i`/`e`/`y` candidates exist, skipping
 * mask allocation entirely.
 */
function scanAndTokens(text: string): ConjToken[] {
  if (!AND_CANDIDATE_RE.test(text)) return [];
  const mask = buildSkipMask(text);
  return findConjunctionTokens(text, mask);
}

/**
 * Rule: AND_COPULA — hard-flag `e` used as the "and" conjunction.
 *
 * Standalone `e` collides with the copula `é`/`e` ("is"). Emit a warning
 * regardless of surrounding context. Opt-in via `createLinter({ policy:
 * { strictSpec: true }})`.
 */
export const AND_COPULA_RULE: ALUPECRule = {
  id: 'ALUPEC_FUNC_AND_COPULA',
  name: "`e` as 'and' collides with the copula",
  category: 'function-word',
  severity: 'warning',
  scope: 'document',
  message:
    "`e`/`é` is the copula 'is' in Kriolu — use `ku` (NP) or `y`/`i` (clausal) for 'and'.",
  validate: (text: string): RuleMatch[] => {
    const tokens = scanAndTokens(text);
    const matches: RuleMatch[] = [];
    for (const tok of tokens) {
      if (tok.char !== 'e') continue;
      matches.push({
        start: tok.index,
        end: tok.index + tok.raw.length,
        found: tok.raw,
      });
    }
    return matches;
  },
};

/**
 * Rule: AND_NP_NUDGE — nudge `i`/`y` between two capitalized neighbors toward
 * `ku` (preferred per ALUPEC for NP coordination, see APiCS Survey 31 on
 * Brava). Stays silent on clausal coordination (lowercase neighbors).
 * Opt-in via `createLinter({ policy: { strictSpec: true }})`.
 */
export const AND_NP_NUDGE_RULE: ALUPECRule = {
  id: 'ALUPEC_FUNC_AND_NP_NUDGE',
  name: "Prefer `ku` for NP coordination",
  category: 'function-word',
  severity: 'info',
  scope: 'document',
  message: "NP coordination — consider `ku` (preferred per ALUPEC spec for two nouns).",
  validate: (text: string): RuleMatch[] => {
    const tokens = scanAndTokens(text);
    const matches: RuleMatch[] = [];
    for (const tok of tokens) {
      if (tok.char === 'e') continue;
      if (!isNounPhraseContext(text, tok.index, tok.raw.length)) continue;
      matches.push({
        start: tok.index,
        end: tok.index + tok.raw.length,
        found: tok.raw,
      });
    }
    return matches;
  },
};

/**
 * All function word rules registered by default.
 *
 * `AND_COPULA_RULE` and `AND_NP_NUDGE_RULE` are intentionally excluded —
 * they are opt-in via `createLinter({ policy: { strictSpec: true }})`.
 */
export const FUNCTION_WORD_RULES: ALUPECRule[] = [
  PRA_RULE,
  N_APOSTROPHE_RULE,
  K_APOSTROPHE_RULE,
  D_APOSTROPHE_RULE,
  AND_CONSISTENCY_RULE,
];
