import { test, expect } from "@playwright/test";
import goldenPairsRaw from "./llm-regression/golden-pairs.json";
import { scoreALUPECCompliance } from "@papia/text-core";
import {
  ALUPEC_PASS_THRESHOLD,
  checkAcceptable,
  checkForbidden,
  checkKeywords,
} from "../src/eval/score";
import type { GoldenPair } from "../src/eval/types";

const goldenPairs = goldenPairsRaw as GoldenPair[];

/**
 * LLM Regression Tests — Golden Pairs
 *
 * These tests hit the live /api/translate endpoint and check that key Kriolu
 * terms appear in the output. They require:
 * - Dev server running on localhost:3001
 * - Valid GOOGLE_GENERATIVE_AI_API_KEY in .env.local
 *
 * Excluded from default test runs. Run manually:
 *   pnpm test:llm-regression
 *
 * Scoring helpers (`checkKeywords`, `checkAcceptable`, `checkForbidden`) are
 * imported from `src/eval/score` so the new batch runner shares the exact
 * same scoring logic.
 */

test.describe("LLM Regression — Golden Pairs @llm-regression", () => {
  for (const pair of goldenPairs) {
    test(`${pair.id}: ${pair.description}`, async ({ request }) => {
      const response = await request.post("/api/translate", {
        data: {
          text: pair.sourceText,
          variant: "Sotavento",
          glossary: [],
          userWords: [],
        },
      });

      expect(response.status()).toBe(200);
      const body = await response.json();
      const translation = body.translation as string;
      expect(translation).toBeTruthy();

      // Assert expected keywords present (all must match)
      const keywordHits = checkKeywords(translation, pair.expectedKeywords);
      expect(
        keywordHits.missing,
        `Missing expected keywords [${keywordHits.missing.join(", ")}] in translation: "${translation}"`
      ).toEqual([]);

      // Assert at least one acceptable keyword present (if specified)
      if (pair.acceptableKeywords?.length) {
        const acceptableHits = checkAcceptable(
          translation,
          pair.acceptableKeywords
        );
        expect(
          acceptableHits.matched,
          `Expected at least one of [${pair.acceptableKeywords.join(", ")}] in translation: "${translation}"`
        ).toBe(true);
      }

      // Assert forbidden patterns absent
      const forbiddenHits = checkForbidden(translation, pair.forbiddenPatterns);
      expect(
        forbiddenHits.found,
        `Forbidden patterns [${forbiddenHits.found.join(", ")}] found in translation: "${translation}"`
      ).toEqual([]);

      // ALUPEC compliance check
      const compliance = scoreALUPECCompliance(translation);
      expect(
        compliance.score,
        `ALUPEC compliance ${(compliance.score * 100).toFixed(0)}% (${compliance.violationCount} violations in ${compliance.wordCount} words) for "${pair.id}"`
      ).toBeGreaterThanOrEqual(ALUPEC_PASS_THRESHOLD);
    });
  }
});
