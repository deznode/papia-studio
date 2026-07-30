import { normalizeText } from "../tokenizer/normalize.js";
import type { TMEntry } from "./types.js";
import type { TMLookupResult } from "./lookup.js";

/**
 * Compute word-level Levenshtein edit distance between two word arrays.
 * Used internally by fuzzy matching. Exported for testing.
 */
export function wordEditDistance(a: string[], b: string[]): number {
  const m = a.length;
  const n = b.length;

  // Optimize: use single-row DP (only need previous row)
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array<number>(n + 1);

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        curr[j] = prev[j - 1]!;
      } else {
        curr[j] = 1 + Math.min(prev[j]!, curr[j - 1]!, prev[j - 1]!);
      }
    }
    [prev, curr] = [curr, prev];
  }

  return prev[n]!;
}

/** Map a similarity score (0-1) to an industry-standard match band. */
function scoreToBand(score: number): TMLookupResult["band"] {
  if (score >= 1.0) return "100%";
  if (score >= 0.95) return "95-99%";
  if (score >= 0.85) return "85-94%";
  return "75-84%";
}

/**
 * Extract lowercased words from text.
 * Uses a fast regex split instead of the full tokenizer since we only need
 * word strings (no offsets or token types) for edit distance comparison.
 */
function extractWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}']+/u)
    .filter((w) => w.length > 0);
}

/**
 * Find fuzzy matches for a query string against TM entries using word-level edit distance.
 *
 * Algorithm:
 * 1. Normalize and tokenize the query into words
 * 2. For each TM entry, tokenize its sourceNormalized into words
 * 3. Pre-filter by word count ratio (skip entries that can't possibly meet threshold)
 * 4. Compute word-level edit distance and derive similarity score
 * 5. Filter by threshold, sort by score descending
 *
 * @param query - Raw source text to look up (will be normalized internally)
 * @param entries - TM entries to search against
 * @param options.threshold - Minimum similarity score (default 0.75)
 * @param options.maxResults - Maximum results to return (default 50)
 */
export function tmLookupFuzzy(
  query: string,
  entries: TMEntry[],
  options?: { threshold?: number; maxResults?: number }
): TMLookupResult[] {
  const threshold = options?.threshold ?? 0.75;
  const maxResults = options?.maxResults ?? 50;

  const normalized = normalizeText(query);
  const queryWords = extractWords(normalized);
  const queryLen = queryWords.length;

  if (queryLen === 0) return [];

  const results: TMLookupResult[] = [];

  for (const entry of entries) {
    const entryWords = extractWords(entry.sourceNormalized);
    const entryLen = entryWords.length;

    if (entryLen === 0) continue;

    // Pre-filter: if word count ratio is too different, skip
    const maxLen = Math.max(queryLen, entryLen);
    const minLen = Math.min(queryLen, entryLen);
    if (minLen / maxLen < threshold) continue;

    const distance = wordEditDistance(queryWords, entryWords);
    const score = 1 - distance / maxLen;

    if (score >= threshold) {
      results.push({
        entry,
        matchType: score >= 1.0 ? "exact" : "fuzzy",
        score,
        band: scoreToBand(score),
      });
    }
  }

  results.sort(
    (a, b) =>
      b.score - a.score || b.entry.updatedAt.localeCompare(a.entry.updatedAt)
  );

  return results.slice(0, maxResults);
}
