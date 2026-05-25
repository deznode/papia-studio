/**
 * c/q Elimination Rules (orthography)
 *
 * ALUPEC has no bare `c` or `q` — both are Portuguese-orthography interference.
 * The hard /k/ sound is written `k`, the soft /s/ sound is written `s`:
 *
 * - `ca` / `co` / `cu` / `c`+consonant / word-final `c` → `k`   (kaza, kor, kuza, klaru)
 * - `ce` / `ci`                                         → `s`   (sidadi, sentru)
 * - `qu`+`e`/`i` (silent u)                             → `k`   (que→ki, aquel→akel)
 * - `qu`+`a`/`o`                                        → `ku`  (kuatu, kuandu)
 * - bare `q`                                            → `k`
 *
 * Modeled on `CH_TO_TX_RULE` (high-confidence `validate()` pattern, NOT
 * wordlist-gated): the wordlist is 100% k-spelled with no c-form variants, so
 * there is nothing to confirm against. Already owned elsewhere and excluded
 * here to avoid double-firing:
 *   - `ch` → `tx`  (DIGRAPH_TX — C_HARD excludes a following `h`)
 *   - `ç`  → `s`   (CHAR_CEDILLA — distinct codepoint, never matched here)
 *
 * Defuse-first posture (spec-042 / FR-002): every rule emits `severity:
 * "warning"` with `data.expected` UNSET — no autofix this release. The
 * actionable target lives in the rule message; autofix may land in a later
 * patch once field-tested. There is intentionally NO `computeExpected` case
 * and NO `validateDigraphMatch` entry for these rules.
 */

import type { ALUPECRule, RuleContext, RuleMatch } from "../types.js";
import { isProperNoun } from "../proper-nouns.js";
import { getFullWord } from "../word-utils.js";
import { isParentheticalGloss } from "../parenthetical-gloss.js";

/**
 * Hard `c`: a `c` NOT followed by a front vowel (`e i é í ê î`) and NOT followed
 * by `h` (which is `ch`, owned by DIGRAPH_TX). Covers `c`+back-vowel,
 * `c`+consonant, and word-final `c`. Suggests `k`. Circumflex front vowels are
 * excluded here so they fall to C_SOFT, since `c` is soft (/s/) before any
 * front vowel including the circumflex forms (e.g. `cêdo`→`sedo`).
 */
const C_HARD_PATTERN = /c(?![eiéíêîh])/giu;

/** Soft `c`: a `c` followed by a front vowel (`e i é í ê î`). Suggests `s`. */
const C_SOFT_PATTERN = /c(?=[eiéíêî])/giu;

/**
 * `q` in any position. Matches the `qu` cluster when a vowel follows (silent-u
 * `qu`→`k` before e/i, or `qu`→`ku` before a/o), otherwise a bare `q`→`k`.
 * Any `q` is invalid in ALUPEC, so no leading word boundary is required.
 */
const Q_PATTERN = /qu(?=[aeioáéíóú])|q/giu;

/**
 * Whole-word tokens that a more specific function-word or calque rule already
 * owns and gives better-targeted advice for. The generic c/q hint ("use k")
 * would point at a still-wrong intermediate form, so the c/q family defers:
 *   - `co`     → `ALUPEC_FUNC_K_APOSTROPHE` (suggests `ku`, not `ko`)
 *   - `porque` → `ALUPEC_CALQUE_PORQUE`    (suggests `pamodi`, not `porke`)
 *
 * Curated stopgap matched against the lowercased full word. The principled fix
 * is a cross-rule ownership/priority mechanism (tracked as a follow-up); until
 * then, new function-word/calque tokens containing `c`/`q` must be added here.
 */
const RULE_OWNED_TOKENS = new Set(["co", "porque"]);

/**
 * Shared carve-out filter for the c/q family. Mirrors `CH_TO_TX_RULE`:
 * suppresses matches inside skip-mask regions, brand/proper-noun tokens, and
 * English parenthetical glosses. Also defers whole words already owned by a
 * more specific rule (`RULE_OWNED_TOKENS`). User-dictionary suppression is
 * automatic via the linter loop (`getFullWord` post-filter), so it is not
 * repeated here.
 *
 * No `expected` is emitted — defuse-first (FR-002).
 */
function validateBareCorQ(
  text: string,
  ctx: RuleContext,
  pattern: RegExp
): RuleMatch[] {
  const matches: RuleMatch[] = [];
  for (const m of text.matchAll(pattern)) {
    if (m.index === undefined) continue;
    if (ctx.skipMask[m.index]) continue;

    const fullWord = getFullWord(text, m.index, m.index + m[0].length);
    if (isProperNoun(fullWord)) continue;
    if (RULE_OWNED_TOKENS.has(fullWord.toLowerCase())) continue;

    // Re-derive Unicode full-word offsets so the gloss heuristic can inspect
    // the surrounding parenthetical context (matches CH_TO_TX_RULE).
    let fullStart = m.index;
    while (fullStart > 0 && /[\p{L}\p{N}\p{M}_]/u.test(text[fullStart - 1]!))
      fullStart--;
    const fullEnd = fullStart + fullWord.length;
    if (isParentheticalGloss(text, fullStart, fullEnd)) continue;

    matches.push({
      start: m.index,
      end: m.index + m[0].length,
      found: m[0],
      // expected intentionally UNSET (defuse-first, FR-002)
    });
  }
  return matches;
}

export const C_HARD_RULE: ALUPECRule = {
  id: "ALUPEC_ORTHO_C_HARD",
  name: "Use k instead of hard c",
  category: "orthography",
  severity: "warning",
  message: "ALUPEC has no hard 'c' — use 'k' (e.g. 'kaza', 'klaru')",
  validate: (text, ctx) => validateBareCorQ(text, ctx, C_HARD_PATTERN),
};

export const C_SOFT_RULE: ALUPECRule = {
  id: "ALUPEC_ORTHO_C_SOFT",
  name: "Use s instead of soft c",
  category: "orthography",
  severity: "warning",
  message: "ALUPEC has no soft 'c' — use 's' (e.g. 'sidadi', 'sentru')",
  validate: (text, ctx) => validateBareCorQ(text, ctx, C_SOFT_PATTERN),
};

export const Q_RULE: ALUPECRule = {
  id: "ALUPEC_ORTHO_Q",
  name: "Use k instead of q",
  category: "orthography",
  severity: "warning",
  message: "ALUPEC has no 'q' — use 'k' (or 'ku' before 'a'/'o')",
  validate: (text, ctx) => validateBareCorQ(text, ctx, Q_PATTERN),
};

/**
 * The c/q elimination rule family. Spread into `ALL_ALUPEC_RULES`.
 */
export const C_ELISION_RULES: ALUPECRule[] = [C_HARD_RULE, C_SOFT_RULE, Q_RULE];
