/**
 * Tokenizer Module
 *
 * Text normalization, sentence segmentation, word tokenization,
 * multi-word expression detection, and pipeline orchestration.
 */

// Types
export type { SentenceInfo, Token, TokenizeResult } from './types';

// Normalization (Phase 1A)
export { normalizeText, normalizeTMKey } from './normalize';

// Sentence segmentation (Phase 5A)
export { segmentSentences } from './segment-sentences';

// Word tokenization (Phase 5B)
export { tokenizeWords } from './tokenize-words';

// Phrase detection (Phase 5C)
export { detectPhrases, MWE_LIST } from './phrases';

// Pipeline orchestrator (Phase 5D)
export { tokenize } from './pipeline';
