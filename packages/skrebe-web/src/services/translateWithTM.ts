import {
  deriveSegments,
  normalizeTMKey,
  tmLookup,
  segmentSentenceTexts,
} from "@papia/text-core";
import type { TMBand, TMEntry } from "@papia/text-core";
import {
  translateToKriolu,
  type TranslateOptions,
  type TranslationResult,
} from "./translationService";
import type { Variant } from "@/types";

/** Source/target snapshot of a TM match used to power the gutter tooltip. */
export interface TMSegmentMatch {
  source: string;
  target: string;
}

export interface TMTranslationResult extends TranslationResult {
  /** Sentences resolved from Translation Memory. */
  tmHits: number;
  /** Sentences sent to the LLM. */
  llmHits: number;
  /** Total source paragraphs (gutter is paragraph-grained). */
  totalParagraphs: number;
  /** Per-paragraph best TM band across its matched sentences; null if none matched. */
  segmentBands?: (TMBand | null)[];
  /** Per-paragraph best matched sentence (source+target) for the tooltip; null if none. */
  segmentMatches?: (TMSegmentMatch | null)[];
  /** Per-paragraph: true iff the paragraph has ≥1 matched AND ≥1 unmatched sentence. */
  segmentPartial?: boolean[];
}

/** Band ranking so the paragraph aggregate reports its strongest sentence match. */
const BAND_RANK: Record<TMBand, number> = {
  "100%": 3,
  "95-99%": 2,
  "85-94%": 1,
  "75-84%": 0,
};

/**
 * Translate source text with TM pre-translate (exact + fuzzy matching),
 * sentence-grained (spec D3 / G2).
 *
 * For each source paragraph, split into sentences:
 * - If TM has an exact or fuzzy match for a sentence → reuse stored translation
 * - If NO sentence matched, retry the whole-paragraph key → reuse it as one unit
 *   (this is how `alignSentencePairs`' count-mismatch entries are reached)
 * - Otherwise → batch with other unmatched sentences and send to the LLM
 *
 * Stitches sentence targets back into paragraphs, then paragraphs back into
 * the document, in original order.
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
      segmentBands: [],
      segmentMatches: [],
      segmentPartial: [],
    };
  }

  const fuzzyOptions =
    fuzzyThreshold != null ? { threshold: fuzzyThreshold } : undefined;

  // Per paragraph: the resolved target of each sentence (null until filled),
  // plus the best band/match seen and whether any sentence missed. `bestBand`
  // doubles as "at least one sentence matched" — it is set on exactly that branch.
  type ParaState = {
    sentenceTargets: (string | null)[];
    bestBand: TMBand | null;
    bestMatch: TMSegmentMatch | null;
    anyMissed: boolean;
  };
  const paras: ParaState[] = [];
  const unmatched: { pIdx: number; sIdx: number; text: string }[] = [];
  let tmHits = 0;

  for (let p = 0; p < totalParagraphs; p++) {
    const paragraphText = sourceParagraphs[p]!.text;
    const sentences = segmentSentenceTexts(paragraphText);
    const state: ParaState = {
      sentenceTargets: new Array(sentences.length).fill(null),
      bestBand: null,
      bestMatch: null,
      anyMissed: false,
    };
    // Misses are held locally until the paragraph-key fallback below has had
    // its say — a paragraph that resolves whole must not also queue sentences.
    const localMisses: { sIdx: number; text: string }[] = [];

    for (let s = 0; s < sentences.length; s++) {
      const sentence = sentences[s]!;
      const top = tmLookup(
        normalizeTMKey(sentence),
        tmEntries,
        fuzzyOptions
      )[0];
      if (top) {
        state.sentenceTargets[s] = top.entry.targetText;
        tmHits++;
        if (
          state.bestBand === null ||
          BAND_RANK[top.band] > BAND_RANK[state.bestBand]
        ) {
          state.bestBand = top.band;
          state.bestMatch = {
            source: top.entry.sourceText,
            target: top.entry.targetText,
          };
        }
      } else {
        state.anyMissed = true;
        localMisses.push({ sIdx: s, text: sentence });
      }
    }

    // Paragraph-key fallback. `alignSentencePairs` stores a whole-paragraph
    // entry whenever source and target sentence counts differ, so for such a
    // paragraph no per-sentence key can ever match. Probe the coarse key when
    // nothing matched at sentence grain, otherwise those rows are dead on write
    // and reuse regresses below the pre-G2 paragraph-grained behavior.
    // Sentence-grained matches always win: this only runs on an all-miss
    // paragraph, and only for multi-sentence ones (a single-sentence paragraph
    // already queried this exact key above).
    if (state.bestBand === null && sentences.length >= 2) {
      const top = tmLookup(
        normalizeTMKey(paragraphText),
        tmEntries,
        fuzzyOptions
      )[0];
      if (top) {
        // The paragraph resolves as one unit; collapse to a single target.
        state.sentenceTargets = [top.entry.targetText];
        state.bestBand = top.band;
        state.bestMatch = {
          source: top.entry.sourceText,
          target: top.entry.targetText,
        };
        state.anyMissed = false;
        // The entry covers every sentence in the paragraph, and `tmHits` is
        // sentence-grained.
        tmHits += sentences.length;
        localMisses.length = 0;
      }
    }

    for (const m of localMisses) {
      unmatched.push({ pIdx: p, sIdx: m.sIdx, text: m.text });
    }
    paras.push(state);
  }

  const llmHits = unmatched.length;

  // Send only unmatched sentences to the LLM, one per paragraph-block so
  // deriveSegments can split the response back.
  let llmResult: TranslationResult | undefined;
  if (llmHits > 0) {
    const unmatchedTexts = unmatched.map((u) => u.text);
    llmResult = await translateToKriolu(
      unmatchedTexts.join("\n\n"),
      variant,
      options
    );
    const parts = deriveSegments(llmResult.translation);

    if (parts.length === unmatched.length) {
      unmatched.forEach((u, j) => {
        paras[u.pIdx]!.sentenceTargets[u.sIdx] = parts[j]?.text ?? "";
      });
    } else {
      // Sentence-level G4: count drift → translate each unmatched sentence
      // individually (unambiguous 1:1 mapping). Sequential to stay gentle on
      // the translate route's rate limit; rare path.
      console.warn(
        `[TM] LLM returned ${parts.length} blocks for ${unmatched.length} sent; falling back to per-sentence translation to preserve alignment.`
      );
      const perSentence: TranslationResult[] = [];
      for (const u of unmatched) {
        perSentence.push(await translateToKriolu(u.text, variant, options));
      }
      unmatched.forEach((u, j) => {
        paras[u.pIdx]!.sentenceTargets[u.sIdx] =
          perSentence[j]?.translation ?? "";
      });
      llmResult = perSentence[perSentence.length - 1] ?? llmResult;
    }
  }

  // Stitch + build per-paragraph gutter arrays.
  const segmentBands: (TMBand | null)[] = [];
  const segmentMatches: (TMSegmentMatch | null)[] = [];
  const segmentPartial: boolean[] = [];
  const paragraphTexts = paras.map((state) => {
    segmentBands.push(state.bestBand);
    segmentMatches.push(state.bestMatch);
    segmentPartial.push(state.bestBand !== null && state.anyMissed);
    return state.sentenceTargets.map((t) => t ?? "").join(" ");
  });
  const translation = paragraphTexts.join("\n\n");

  return {
    translation,
    provider:
      llmHits === 0
        ? "tm"
        : tmHits > 0
          ? "hybrid"
          : (llmResult?.provider ?? "none"),
    model: llmResult?.model,
    rateLimit: llmResult?.rateLimit,
    tmHits,
    llmHits,
    totalParagraphs,
    segmentBands,
    segmentMatches,
    segmentPartial,
  };
}
