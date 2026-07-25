import { segmentSentences } from "../tokenizer/segment-sentences.js";

/**
 * One aligned source↔target unit for TM ingestion.
 *
 * `sentenceIndex` is set (0-based) for sentence-grained pairs; undefined for a
 * whole-paragraph pair (the count-mismatch / single-sentence fallback).
 */
export interface SentencePair {
  source: string;
  target: string;
  sentenceIndex?: number;
}

/**
 * Pair a source paragraph's sentences with its target translation's, using the
 * count-match strategy (spec G2, D1) — deliberately NO bilingual aligner.
 *
 * - Both paragraphs segment into the SAME number of sentences (and there is
 *   more than one) → pair positionally, `sentenceIndex` 0..N-1.
 * - Otherwise (counts differ, or a single sentence) → ONE whole-paragraph pair
 *   with `sentenceIndex` undefined (identical to pre-G2 behavior).
 *
 * Pure; no I/O.
 */
export function alignSentencePairs(
  sourcePara: string,
  targetPara: string
): SentencePair[] {
  const src = segmentSentences(sourcePara);
  const tgt = segmentSentences(targetPara);
  if (src.length >= 2 && src.length === tgt.length) {
    return src.map((s, i) => ({
      source: s.text,
      target: tgt[i]!.text,
      sentenceIndex: i,
    }));
  }
  return [{ source: sourcePara, target: targetPara }];
}
