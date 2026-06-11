/**
 * Pure scoring for the Translation Memory eval (TM Phase 0).
 *
 * Exercises the same `tmLookup` code path the editor's `translateWithTM` uses,
 * but offline: builds an in-memory corpus of `TMEntry` objects from English
 * source text and classifies each query as TP / TN / FP / FN / wrong-match.
 *
 * The matcher compares against `entry.sourceNormalized` (English), so the
 * Kriolu `targetText` is inert here — we fill it with a synthetic marker.
 */
import { normalizeTMKey, tmLookup } from "@papia/text-core";
import type { TMEntry } from "@papia/text-core";
import type {
  TMCorpusItem,
  TMEvalCases,
  TMQueryCase,
  TMQueryOutcome,
  TMSegmentationCase,
  TMSegmentationComparison,
  TMThresholdMetrics,
} from "./types";

/** Fixed timestamp so entries are deterministic (sort tie-break uses updatedAt). */
const FIXED_TS = "2026-01-01T00:00:00.000Z";

/** Build a deterministic `TMEntry` from a corpus item. */
export function toEntry(item: TMCorpusItem): TMEntry {
  return {
    id: item.id,
    sourceText: item.source,
    targetText: item.target ?? `tm:${item.id}`,
    sourceNormalized: normalizeTMKey(item.source),
    confidence: 1,
    approved: true,
    bundleId: "eval",
    createdAt: FIXED_TS,
    updatedAt: FIXED_TS,
    sourceLanguage: "en",
    targetLanguage: "kea",
  };
}

/**
 * Split a paragraph into sentences with a simple boundary heuristic.
 *
 * Deliberately naive — it stands in for the future Kriolu sentence tokenizer
 * (Theme 10). The whole point of the segmentation comparison is to measure how
 * much reuse a real sentence segmenter would unlock over today's paragraph-only
 * unit, so a placeholder splitter is appropriate.
 */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * Score one query against the corpus at a given fuzzy threshold.
 *
 * Mirrors `translateWithTM`: normalizes the query with `normalizeTMKey`, then
 * `tmLookup` (exact-first, fuzzy fallback). The top result is the candidate.
 */
export function scoreTMQuery(
  query: TMQueryCase,
  entries: TMEntry[],
  threshold: number
): TMQueryOutcome {
  const results = tmLookup(normalizeTMKey(query.query), entries, { threshold });
  const top = results[0];
  const topId = top?.entry.id ?? null;
  const topScore = top?.score ?? 0;
  const topBand = top?.band ?? null;

  let outcome: TMQueryOutcome["outcome"];
  if (query.expect === null) {
    outcome = topId === null ? "true-negative" : "false-positive";
  } else if (topId === null) {
    outcome = "false-negative";
  } else if (topId === query.expect) {
    outcome = "true-positive";
  } else {
    outcome = "wrong-match";
  }

  return {
    id: query.id,
    kind: query.kind,
    expect: query.expect,
    topId,
    topScore,
    topBand,
    outcome,
    correct: outcome === "true-positive" || outcome === "true-negative",
  };
}

/** Aggregate per-query outcomes into threshold-level metrics. */
export function summarizeThreshold(
  threshold: number,
  outcomes: TMQueryOutcome[]
): TMThresholdMetrics {
  let truePositives = 0;
  let trueNegatives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;
  let wrongMatches = 0;
  const bandHistogram: Record<string, number> = {};

  for (const o of outcomes) {
    switch (o.outcome) {
      case "true-positive":
        truePositives++;
        if (o.topBand)
          bandHistogram[o.topBand] = (bandHistogram[o.topBand] ?? 0) + 1;
        break;
      case "true-negative":
        trueNegatives++;
        break;
      case "false-positive":
        falsePositives++;
        break;
      case "false-negative":
        falseNegatives++;
        break;
      case "wrong-match":
        wrongMatches++;
        break;
    }
  }

  const positives = truePositives + falseNegatives + wrongMatches;
  const negatives = trueNegatives + falsePositives;
  const returnedMatches = truePositives + falsePositives + wrongMatches;

  return {
    threshold,
    positives,
    negatives,
    truePositives,
    trueNegatives,
    falsePositives,
    falseNegatives,
    wrongMatches,
    recall: positives === 0 ? 0 : truePositives / positives,
    precision: returnedMatches === 0 ? 1 : truePositives / returnedMatches,
    bandHistogram,
  };
}

/**
 * Run the whole query set at one threshold and summarize.
 *
 * `entries` is derived purely from `cases.corpus` and is identical across a
 * threshold sweep, so a caller running multiple thresholds can build it once
 * and pass it in to avoid rebuilding it per threshold.
 */
export function runThreshold(
  cases: TMEvalCases,
  threshold: number,
  entries: TMEntry[] = cases.corpus.map(toEntry)
): { metrics: TMThresholdMetrics; outcomes: TMQueryOutcome[] } {
  const outcomes = cases.queries.map((q) =>
    scoreTMQuery(q, entries, threshold)
  );
  return { metrics: summarizeThreshold(threshold, outcomes), outcomes };
}

/**
 * Compare paragraph-level vs sentence-level reuse over the segmentation cases.
 *
 * - **Paragraph-level** (today's behavior): the whole `querySource` is one unit.
 *   If it matches its `entrySource` above threshold, ALL its sentences count as
 *   reused; otherwise none do (all-or-nothing).
 * - **Sentence-level** (future tokenizer): every sentence is its own unit. The
 *   corpus is the pool of all entry sentences; each query sentence that finds a
 *   match counts as reused.
 *
 * The delta between the two reuse rates is the Tokenizer (Theme 10) ROI.
 */
export function compareSegmentation(
  segCases: TMSegmentationCase[],
  threshold: number
): TMSegmentationComparison {
  let totalSentences = 0;
  let paragraphReusedSentences = 0;
  let sentenceReusedSentences = 0;

  // Sentence-level corpus: every sentence from every entry paragraph.
  const sentenceEntries: TMEntry[] = [];
  for (const c of segCases) {
    splitSentences(c.entrySource).forEach((sentence, i) => {
      sentenceEntries.push(toEntry({ id: `${c.id}#${i}`, source: sentence }));
    });
  }

  // Paragraph-level corpus: each entry paragraph as a single unit.
  const paragraphEntries = segCases.map((c) =>
    toEntry({ id: c.id, source: c.entrySource })
  );

  for (const c of segCases) {
    const querySentences = splitSentences(c.querySource);
    totalSentences += querySentences.length;

    // Paragraph-level: one all-or-nothing lookup for the whole query paragraph.
    const paraResult = tmLookup(
      normalizeTMKey(c.querySource),
      paragraphEntries,
      { threshold }
    );
    if (paraResult[0]) {
      paragraphReusedSentences += querySentences.length;
    }

    // Sentence-level: independent lookup per query sentence.
    for (const sentence of querySentences) {
      const sResult = tmLookup(normalizeTMKey(sentence), sentenceEntries, {
        threshold,
      });
      if (sResult[0]) sentenceReusedSentences++;
    }
  }

  return {
    threshold,
    totalSentences,
    paragraphReusedSentences,
    sentenceReusedSentences,
    paragraphReuseRate:
      totalSentences === 0 ? 0 : paragraphReusedSentences / totalSentences,
    sentenceReuseRate:
      totalSentences === 0 ? 0 : sentenceReusedSentences / totalSentences,
  };
}
