import { deriveSegments, normalizeText } from "@papia/text-core";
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

/** Build a Map index for O(1) lookup by sourceNormalized (most recent entry wins). */
function buildTMIndex(entries: TMEntry[]): Map<string, TMEntry> {
  const index = new Map<string, TMEntry>();
  for (const entry of entries) {
    const existing = index.get(entry.sourceNormalized);
    if (!existing || entry.updatedAt > existing.updatedAt) {
      index.set(entry.sourceNormalized, entry);
    }
  }
  return index;
}

/**
 * Translate source text with TM pre-translate.
 *
 * For each source paragraph:
 * - If TM has an exact match → use stored translation (free, instant)
 * - If no match → batch with other unmatched paragraphs and send to LLM
 *
 * Stitches results back together in original paragraph order.
 */
export async function translateWithTM(
  sourceText: string,
  variant: Variant,
  tmEntries: TMEntry[],
  options?: TranslateOptions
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

  // Phase 1: Check TM for each source paragraph via indexed lookup
  const tmIndex = buildTMIndex(tmEntries);
  const results: (string | null)[] = new Array(totalParagraphs).fill(null);
  const unmatchedIndices: number[] = [];
  let tmHits = 0;

  for (let i = 0; i < totalParagraphs; i++) {
    const normalized = normalizeText(sourceParagraphs[i].text);
    const match = tmIndex.get(normalized);
    if (match) {
      results[i] = match.targetText;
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
