import { scoreALUPECCompliance } from "@papia/text-core";
import type { GoldenPair, PairResult } from "./types";

/**
 * Minimum ALUPEC compliance score (0.0–1.0) required for a golden pair to pass.
 * Mirrors the threshold previously hardcoded in `e2e/llm-regression.spec.ts`.
 */
export const ALUPEC_PASS_THRESHOLD = 0.7;

export function checkKeywords(
  translation: string,
  expected: string[]
): { found: string[]; missing: string[] } {
  const lower = translation.toLowerCase();
  const found: string[] = [];
  const missing: string[] = [];
  for (const keyword of expected) {
    if (lower.includes(keyword.toLowerCase())) {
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
    if (lower.includes(kw.toLowerCase())) {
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
