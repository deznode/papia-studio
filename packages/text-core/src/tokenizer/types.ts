/**
 * Prose paragraph info derived from Markdown-aware splitting.
 *
 * Produced by `segmentParagraphs` for proofread mode (spec 050). Carries the
 * original document offsets so downstream code can map back to absolute
 * char positions (paragraph-hash, CM6 decorations, stale detection).
 *
 * Distinct from `bundle/segments.ts::ParagraphInfo` (which is the bilingual
 * segment-approval surface) — the proofread surface needs Markdown-aware
 * splitting + per-item kind classification.
 */
export interface ProseParagraph {
  /** Zero-based paragraph index within the input text */
  index: number;
  /** Paragraph text (trimmed; lines joined by `\n` for multi-line prose) */
  text: string;
  /** Paragraph classification — controls per-item addressability */
  kind: "prose" | "list-item" | "blockquote";
  /** Start char offset in the input text (inclusive, of trimmed text) */
  startOffset: number;
  /** End char offset in the input text (exclusive, of trimmed text) */
  endOffset: number;
}

/** Sentence info derived from text splitting (mirrors ParagraphInfo pattern) */
export interface SentenceInfo {
  /** Zero-based sentence index within the input text */
  index: number;
  /** Sentence text (trimmed) */
  text: string;
  /** Start character offset in the input text */
  start: number;
  /** End character offset in the input text (exclusive) */
  end: number;
}

/** A token produced by word tokenization or phrase detection */
export interface Token {
  /** Token text */
  text: string;
  /** Start character offset in the input text */
  start: number;
  /** End character offset in the input text (exclusive) */
  end: number;
  /** Token classification */
  type: "word" | "punctuation" | "phrase";
}

/** Combined result from the full tokenization pipeline */
export interface TokenizeResult {
  /** Sentences found in the text */
  sentences: SentenceInfo[];
  /** All tokens (words, punctuation, and phrases) with document-level offsets */
  tokens: Token[];
}
