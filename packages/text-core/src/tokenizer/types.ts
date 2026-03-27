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
  type: 'word' | 'punctuation' | 'phrase';
}

/** Combined result from the full tokenization pipeline */
export interface TokenizeResult {
  /** Sentences found in the text */
  sentences: SentenceInfo[];
  /** All tokens (words, punctuation, and phrases) with document-level offsets */
  tokens: Token[];
}
