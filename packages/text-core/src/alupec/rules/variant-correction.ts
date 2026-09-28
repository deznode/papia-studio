/**
 * Variant-Correction Rule (Knowledge Graph Phase 1)
 *
 * Suggests the canonical ALUPEC spelling when a known *orthographic* variant
 * appears in the target text (e.g. "tchobe" → "txobe"). Fires on orthographic
 * variants only — dialect variants are valid alternates (KG-002, deferred) and
 * synonyms are distinct words.
 *
 * `validate`-callback + `scope: "document"`: this rule reads `ctx.skipMask`
 * itself, because `runRule` does not auto-filter validate matches.
 */

import type { ALUPECRule, RuleContext, RuleMatch } from "../types.js";
import { unicodeWord, escapeRegExp } from "../regex-utils.js";
import { preserveCase } from "../preserve-case.js";
import { hasWord, MIN_SUGGESTION_CONFIDENCE } from "../wordlist.js";
import {
  getCanonical,
  getOrthographicVariantStrings,
  type CanonicalMatch,
} from "../../kg/index.js";

// A variant's whole-word regex is a pure function of its (static) string, so
// compile each once and reuse across lints — mirrors how pattern rules reuse
// their module-level regexes (matchAll clones, so there is no shared lastIndex).
const variantRegexCache = new Map<string, RegExp>();
function variantRegex(variant: string): RegExp {
  let re = variantRegexCache.get(variant);
  if (!re) {
    re = new RegExp(unicodeWord(escapeRegExp(variant)), "giu");
    variantRegexCache.set(variant, re);
  }
  return re;
}

export interface VariantScanDeps {
  /** Orthographic variant strings to scan for, longest-first. */
  variantStrings: readonly string[];
  /** Resolve a variant to its best orthographic canonical, or undefined. */
  resolve: (variant: string) => CanonicalMatch | undefined;
  /** True when the token is itself a valid headword (guard against false fires). */
  isHeadword: (word: string) => boolean;
  /** Minimum canonical confidence to emit a suggestion (default 0). */
  minConfidence?: number;
}

/**
 * Pure scan: find orthographic variants in `text` and emit correction matches.
 * Dependency-injected so every branch is unit-testable with synthetic data.
 */
export function scanVariantCorrections(
  text: string,
  ctx: RuleContext,
  deps: VariantScanDeps
): RuleMatch[] {
  const minConf = deps.minConfidence ?? 0;
  const claimed = new Array<boolean>(text.length).fill(false);
  const matches: RuleMatch[] = [];

  // variantStrings are longest-first so a longer variant claims its span before
  // a shorter one nested inside it can match.
  for (const variant of deps.variantStrings) {
    const re = variantRegex(variant);
    for (const m of text.matchAll(re)) {
      const start = m.index;
      if (start === undefined) continue;
      const found = m[0];
      const end = start + found.length;

      if (ctx.skipMask[start]) continue; // masked region (code fence, frontmatter, …)

      let overlaps = false;
      for (let i = start; i < end; i++) {
        if (claimed[i]) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const key = found.toLowerCase();
      if (deps.isHeadword(key)) continue; // token is a valid word — not an error
      const canonical = deps.resolve(key);
      if (!canonical) continue;
      if (canonical.confidence < minConf) continue;

      for (let i = start; i < end; i++) claimed[i] = true;
      // Carry the source's case (Kasa → Kaza): the VS Code quick fix inserts
      // `expected` verbatim rather than going through `applyFix`.
      matches.push({
        start,
        end,
        found,
        expected: preserveCase(found, canonical.word),
      });
    }
  }

  matches.sort((a, b) => a.start - b.start);
  return matches;
}

const REAL_DEPS: VariantScanDeps = {
  variantStrings: getOrthographicVariantStrings(),
  resolve: (v) =>
    getCanonical(v).find((m) => m.relation === "orthographicVariantOf"),
  isHeadword: hasWord,
  minConfidence: MIN_SUGGESTION_CONFIDENCE,
};

export const VARIANT_CORRECTION_RULE: ALUPECRule = {
  id: "ALUPEC_VARIANT_CORRECTION",
  name: "Non-ALUPEC spelling variant",
  category: "orthography",
  severity: "warning",
  message: "This looks like a non-ALUPEC spelling — use the canonical form",
  scope: "document",
  validate: (text, ctx) => scanVariantCorrections(text, ctx, REAL_DEPS),
};

export const VARIANT_CORRECTION_RULES: ALUPECRule[] = [VARIANT_CORRECTION_RULE];
