import { deriveSegments, normalizeTMKey, tmLookup } from "@papia/text-core";
import type { TMEntry } from "@papia/text-core";
import {
  translateToKriolu,
  type TranslateOptions,
  type TranslationResult,
} from "./translationService";
import type { Variant } from "@/types";

export interface TMTranslationResult extends TranslationResult {
  /** Paragraphs resolved from Translation Memory */
  tmHits: number;
  /** Paragraphs sent to LLM */
  llmHits: number;
  /** Total source paragraphs */
  totalParagraphs: number;
}

/**
 * Translate source text with TM pre-translate (exact + fuzzy matching).
 *
 * For each source paragraph:
 * - If TM has an exact or fuzzy match → use stored translation
 * - If no match → batch with other unmatched paragraphs and send to LLM
 *
 * Stitches results back together in original paragraph order.
 */
export async function translateWithTM(
  sourceText: string,
  variant: Variant,
  tmEntries: TMEntry[],
  options?: TranslateOptions,
  fuzzyThreshold?: number
): Promise<TMTranslationResult> {
  const sourceParagraphs = deriveSegments(sourceText);
  const totalParagraphs = sourceParagraphs.length;

  if (totalParagraphs === 0) {
    return {
      translation: "",
      provider: "none",
      tmHits: 0,
      llmHits: 0,
      totalParagraphs: 0,
    };
  }

  // Phase 1: Check TM for each source paragraph via unified lookup (exact + fuzzy)
  const fuzzyOptions =
    fuzzyThreshold != null ? { threshold: fuzzyThreshold } : undefined;
  const results: (string | null)[] = new Array(totalParagraphs).fill(null);
  const unmatchedIndices: number[] = [];
  let tmHits = 0;

  for (let i = 0; i < totalParagraphs; i++) {
    const normalized = normalizeTMKey(sourceParagraphs[i].text);
    const matches = tmLookup(normalized, tmEntries, fuzzyOptions);
    if (matches.length > 0) {
      results[i] = matches[0].entry.targetText;
      tmHits++;
    } else {
      unmatchedIndices.push(i);
    }
  }

  const llmHits = unmatchedIndices.length;

  // Phase 2: Send only unmatched paragraphs to LLM
  let llmResult: TranslationResult | undefined;
  if (llmHits > 0) {
    const textToTranslate = unmatchedIndices
      .map((i) => sourceParagraphs[i].text)
      .join("\n\n");

    llmResult = await translateToKriolu(textToTranslate, variant, options);

    // Split LLM response back into paragraphs
    const llmParagraphs = deriveSegments(llmResult.translation);

    // Map LLM paragraphs back to their original indices
    for (let j = 0; j < unmatchedIndices.length; j++) {
      results[unmatchedIndices[j]] = llmParagraphs[j]?.text ?? "";
    }
  }

  // Phase 3: Stitch results
  const translation = results.map((r) => r ?? "").join("\n\n");

  return {
    translation,
    provider:
      tmHits === totalParagraphs
        ? "tm"
        : tmHits > 0
          ? "hybrid"
          : (llmResult?.provider ?? "none"),
    model: llmResult?.model,
    rateLimit: llmResult?.rateLimit,
    tmHits,
    llmHits,
    totalParagraphs,
  };
}
