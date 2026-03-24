import type { TMEntry } from './types';

/**
 * Result of a TM lookup query.
 */
export interface TMLookupResult {
  entry: TMEntry;
  matchType: 'exact' | 'fuzzy';
  score: number;
  band: '100%' | '95-99%' | '85-94%' | '75-84%';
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
      matchType: 'exact' as const,
      score: 1.0,
      band: '100%' as const,
    }));
}
