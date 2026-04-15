import { test, expect } from "@playwright/test";
import goldenPairsRaw from "./llm-regression/golden-pairs.json";
import { scoreALUPECCompliance } from "@papia/text-core";

interface GoldenPair {
  id: string;
  description: string;
  sourceText: string;
  expectedKeywords: string[];
  acceptableKeywords?: string[];
  forbiddenPatterns?: string[];
}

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
 * To add new pairs, edit e2e/llm-regression/golden-pairs.json.
 * Each pair needs: id, description, sourceText, expectedKeywords.
 * Optional: forbiddenPatterns — strings that indicate failure (refusal, wrong language).
 * Optional: acceptableKeywords — at least ONE must appear (for dialect variation).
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

      const translationLower = translation.toLowerCase();

      // Assert expected keywords present
      for (const keyword of pair.expectedKeywords) {
        expect(
          translationLower,
          `Expected "${keyword}" in translation: "${translation}"`
        ).toContain(keyword.toLowerCase());
      }

      // Assert at least one acceptable keyword present (if specified)
      if (pair.acceptableKeywords?.length) {
        const hasMatch = pair.acceptableKeywords.some((kw) =>
          translationLower.includes(kw.toLowerCase())
        );
        expect(
          hasMatch,
          `Expected at least one of [${pair.acceptableKeywords.join(", ")}] in translation: "${translation}"`
        ).toBe(true);
      }

      // Assert forbidden patterns absent
      for (const forbidden of pair.forbiddenPatterns ?? []) {
        expect(
          translationLower,
          `Forbidden "${forbidden}" found in translation: "${translation}"`
        ).not.toContain(forbidden.toLowerCase());
      }

      // ALUPEC compliance check — translation should score >= 0.7
      const compliance = scoreALUPECCompliance(translation);
      expect(
        compliance.score,
        `ALUPEC compliance ${(compliance.score * 100).toFixed(0)}% (${compliance.violationCount} violations in ${compliance.wordCount} words) for "${pair.id}"`
      ).toBeGreaterThanOrEqual(0.7);
    });
  }
});
