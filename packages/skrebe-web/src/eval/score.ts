import {
  getOrthographicCorrection,
  getOrthographicVariants,
  scoreALUPECCompliance,
} from "@papia/text-core";
import type { GoldenPair, PairResult } from "./types";

/**
 * Minimum ALUPEC compliance score (0.0–1.0) required for a golden pair to pass.
 * Mirrors the threshold previously hardcoded in `e2e/llm-regression.spec.ts`.
 */
export const ALUPEC_PASS_THRESHOLD = 0.7;

/**
 * ADR-0011: a keyword counts as found when the translation contains either
 * the keyword itself OR any of its orthographic equivalents from the bundled
 * wordlist. Bidirectional: keyword may be the canonical (look up its variants)
 * or itself a variant (look up its canonical). Case-insensitive throughout.
 *
 * `lowerTranslation` must be pre-lowercased by the caller (avoids re-doing the
 * work on every keyword in checkKeywords/checkAcceptable loops).
 */
export function matchesKeyword(
  lowerTranslation: string,
  keyword: string
): boolean {
  const lowerKw = keyword.toLowerCase();
  if (lowerTranslation.includes(lowerKw)) return true;
  // Forward: keyword is canonical → check its declared orthographic variants.
  for (const variant of getOrthographicVariants(lowerKw)) {
    if (lowerTranslation.includes(variant.toLowerCase())) return true;
  }
  // Reverse: keyword is itself a variant → check its canonical.
  const canonical = getOrthographicCorrection(lowerKw);
  if (canonical && lowerTranslation.includes(canonical.toLowerCase())) {
    return true;
  }
  return false;
}

export function checkKeywords(
  translation: string,
  expected: string[]
): { found: string[]; missing: string[] } {
  const lower = translation.toLowerCase();
  const found: string[] = [];
  const missing: string[] = [];
  for (const keyword of expected) {
    if (matchesKeyword(lower, keyword)) {
      found.push(keyword);
    } else {
      missing.push(keyword);
    }
  }
  return { found, missing };
}

export function checkAcceptable(
  translation: string,
  acceptable: string[] | undefined
): { matched: boolean; firstMatch: string | null } {
  if (!acceptable?.length) {
    return { matched: true, firstMatch: null };
  }
  const lower = translation.toLowerCase();
  for (const kw of acceptable) {
    if (matchesKeyword(lower, kw)) {
      return { matched: true, firstMatch: kw };
    }
  }
  return { matched: false, firstMatch: null };
}

export function checkForbidden(
  translation: string,
  forbidden: string[] | undefined
): { found: string[] } {
  const lower = translation.toLowerCase();
  const found: string[] = [];
  for (const pattern of forbidden ?? []) {
    if (lower.includes(pattern.toLowerCase())) {
      found.push(pattern);
    }
  }
  return { found };
}

export function scoreGoldenPair(
  pair: GoldenPair,
  translation: string
): PairResult {
  const keywordHits = checkKeywords(translation, pair.expectedKeywords);
  const acceptableHits = checkAcceptable(translation, pair.acceptableKeywords);
  const forbiddenHits = checkForbidden(translation, pair.forbiddenPatterns);
  const compliance = scoreALUPECCompliance(translation);
  const alupecScore = Math.round(compliance.score * 100);

  const pass =
    keywordHits.missing.length === 0 &&
    acceptableHits.matched &&
    forbiddenHits.found.length === 0 &&
    compliance.score >= ALUPEC_PASS_THRESHOLD;

  return {
    id: pair.id,
    description: pair.description,
    sourceText: pair.sourceText,
    translation,
    keywordHits,
    acceptableHits,
    forbiddenHits,
    alupecScore,
    alupecViolations: compliance.violationCount,
    pass,
  };
}
