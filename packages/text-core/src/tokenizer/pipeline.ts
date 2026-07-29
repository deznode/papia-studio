import type { TokenizeResult } from "./types.js";
import { normalizeText } from "./normalize.js";
import { segmentSentences } from "./segment-sentences.js";
import { tokenizeWords } from "./tokenize-words.js";
import { detectPhrases } from "./phrases.js";

/**
 * Full tokenization pipeline.
 *
 * Orchestrates: normalize → segment sentences → tokenize words →
 * detect phrases → return combined result.
 *
 * All offsets in the result are relative to the **normalized** text.
 */
export function tokenize(text: string): TokenizeResult {
  const normalized = normalizeText(text);

  if (!normalized) {
    return { sentences: [], tokens: [] };
  }

  const sentences = segmentSentences(normalized);

  const allTokens = sentences.flatMap((sentence) => {
    // Tokenize words within the sentence
    const wordTokens = tokenizeWords(sentence.text);

    // Translate offsets from sentence-relative to document-relative
    const translated = wordTokens.map((t) => ({
      ...t,
      start: t.start + sentence.start,
      end: t.end + sentence.start,
    }));

    // Detect multi-word expressions
    return detectPhrases(translated);
  });

  return { sentences, tokens: allTokens };
}
