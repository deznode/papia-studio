/**
 * useEffectiveGlossary — merges global + per-bundle glossary entries.
 *
 * Uses a single useLiveQuery to read both the globalGlossary table and
 * the bundle's glossary array. Per-bundle entries override global entries
 * when they share the same source term (case-insensitive).
 *
 * Each returned entry includes an `_origin` field for display purposes.
 */

import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/storage/db';
import type { GlossaryEntry } from '@papia/text-core';

export type EffectiveGlossaryEntry = GlossaryEntry & {
  /** Transient field: where this entry came from */
  _origin: 'global' | 'bundle';
};

/**
 * Merge global glossary entries with per-bundle entries.
 * Per-bundle wins on conflict (key: source.toLowerCase()).
 *
 * Exported for unit testing.
 */
export function mergeGlossaries(
  globalEntries: GlossaryEntry[],
  bundleEntries: GlossaryEntry[]
): EffectiveGlossaryEntry[] {
  const bundleKeys = new Set(
    bundleEntries.map((e) => e.source.toLowerCase())
  );

  const merged: EffectiveGlossaryEntry[] = bundleEntries.map((e) => ({
    ...e,
    _origin: 'bundle' as const,
  }));

  for (const entry of globalEntries) {
    if (!bundleKeys.has(entry.source.toLowerCase())) {
      merged.push({ ...entry, _origin: 'global' as const });
    }
  }

  return merged;
}

/**
 * Hook returning merged glossary entries (global + per-bundle).
 *
 * @param bundleGlossary - Per-bundle glossary entries from the loaded DocumentBundle
 * @returns Merged entries with `_origin` metadata, or empty array while loading
 */
export function useEffectiveGlossary(
  bundleGlossary: GlossaryEntry[] | undefined
): EffectiveGlossaryEntry[] {
  const result = useLiveQuery(
    async () => {
      const globalEntries = await db.globalGlossary.toArray();
      return mergeGlossaries(globalEntries, bundleGlossary ?? []);
    },
    [bundleGlossary]
  );

  return result ?? [];
}
