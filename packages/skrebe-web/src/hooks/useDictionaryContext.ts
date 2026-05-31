/**
 * useDictionaryContext — live `DictionaryContext[]` for translate calls
 * (spec-049 T-15, FR-005 / FR-006).
 *
 * Composes a SINGLE `useLiveQuery` over three Dexie tables —
 * `userPreferences` (the opted-in IDs), `collections` (for `name` +
 * `createdAt`), `collectionEntries` (for the per-entry payload) — and emits
 * an array of `{ collection, entries }` objects sorted by collection
 * `createdAt` ASC.
 *
 * **Risk 5 mitigation:** caller pre-sort is implemented HERE so the
 * server-side `formatDictionaryContext` truncation drops from the END
 * (newest collection first) when the 1000-char budget is exceeded.
 *
 * Returns `null` until the first emit resolves AND an empty array when no
 * collections are enabled. Callers MUST treat `null` and `[]` as
 * "send no `dictionary` field" so the translation prompt stays byte-for-byte
 * identical to the no-dictionary baseline (Risk 7 — prompt-cache invariance).
 */

"use client";

import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { DictionaryContext } from "@/lib/prompts";
import { db } from "@/lib/storage/db";

const KEY = "translationContextCollections";

export function useDictionaryContext(): DictionaryContext[] | null {
  const result = useLiveQuery<DictionaryContext[]>(async () => {
    const prefsRow = await db.userPreferences.get(KEY);
    const enabledIds = Array.isArray(prefsRow?.value)
      ? (prefsRow.value as string[])
      : [];
    if (enabledIds.length === 0) return [];

    const enabledSet = new Set(enabledIds);
    const [collections, entries] = await Promise.all([
      db.collections.where("id").anyOf(enabledIds).toArray(),
      db.collectionEntries.where("collectionId").anyOf(enabledIds).toArray(),
    ]);

    // Sort collections oldest-first (Risk 5) so the formatter's tail-drop
    // truncation evicts the user's NEWEST opt-in last — matches the
    // intuition that older collections are higher-trust glossaries.
    const sortedCollections = [...collections]
      .filter((c) => enabledSet.has(c.id))
      .sort((a, b) => a.createdAt - b.createdAt);

    const entriesByCollection = new Map<string, typeof entries>();
    for (const entry of entries) {
      const bucket = entriesByCollection.get(entry.collectionId);
      if (bucket) bucket.push(entry);
      else entriesByCollection.set(entry.collectionId, [entry]);
    }

    return sortedCollections.map((collection) => ({
      collection: collection.name,
      entries: (entriesByCollection.get(collection.id) ?? [])
        // Caller filters empty english per the DictionaryContextEntry contract
        // (the formatter does not). Sending entries without a gloss would
        // produce noisy `headword (pos): — example` rows for the model.
        .filter((e) => Boolean(e.english && e.english.trim()))
        .map((e) => ({
          headword: e.word,
          ...(e.pos ? { pos: e.pos } : {}),
          english: e.english!,
          ...(e.example ? { example: e.example } : {}),
        })),
    }));
  }, []);

  return useMemo(() => result ?? null, [result]);
}
