/**
 * Tokenizer Module
 *
 * Text normalization, sentence segmentation, word tokenization,
 * multi-word expression detection, and pipeline orchestration.
 */

// Types
export type {
  ProseParagraph,
  SentenceInfo,
  Token,
  TokenizeResult,
} from "./types.js";

// Normalization (Phase 1A)
export { normalizeText, normalizeTMKey } from "./normalize.js";

// Sentence segmentation (Phase 5A)
export { segmentSentences, segmentSentenceTexts } from "./segment-sentences.js";

// Paragraph segmentation + hashing (spec 050 — proofread mode)
export { segmentParagraphs } from "./segment-paragraphs.js";
export {
  normalizeForHash,
  paragraphHash,
  paragraphId,
  paragraphIdShort,
} from "./paragraph-hash.js";

// Word tokenization (Phase 5B)
export { tokenizeWords } from "./tokenize-words.js";

// Phrase detection (Phase 5C)
export { detectPhrases, MWE_LIST } from "./phrases.js";

// Pipeline orchestrator (Phase 5D)
export { tokenize } from "./pipeline.js";
