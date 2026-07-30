import type { TMEntry } from "./types.js";
import { tmLookupFuzzy } from "./fuzzy.js";

/**
 * Match-quality band for a TM lookup result.
 */
export type TMBand = "100%" | "95-99%" | "85-94%" | "75-84%";

/**
 * Result of a TM lookup query.
 */
export interface TMLookupResult {
  entry: TMEntry;
  matchType: "exact" | "fuzzy";
  score: number;
  band: TMBand;
}

/**
 * Find exact matches for a normalized query string in TM entries.
 *
 * Returns results sorted by updatedAt descending (most recent first).
 * First result is the "best" match for pre-translate.
 *
 * Pure function — no Dexie dependency. Caller provides entries array.
 */
export function tmLookupExact(
  query: string,
  entries: TMEntry[]
): TMLookupResult[] {
  return entries
    .filter((e) => e.sourceNormalized === query)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((entry) => ({
      entry,
      matchType: "exact" as const,
      score: 1.0,
      band: "100%" as const,
    }));
}

/**
 * Unified TM lookup: tries exact match first, then falls back to fuzzy.
 *
 * Exact matches are always returned first (score 1.0), followed by any
 * fuzzy matches sorted by score descending.
 */
export function tmLookup(
  query: string,
  entries: TMEntry[],
  fuzzyOptions?: { threshold?: number; maxResults?: number }
): TMLookupResult[] {
  const exactResults = tmLookupExact(query, entries);
  if (exactResults.length > 0) return exactResults;

  return tmLookupFuzzy(query, entries, fuzzyOptions);
}
