/**
 * useCrossRefIndex — live cross-ref index for glossary ↔ dictionary (spec 049 T-07).
 *
 * Composes a SINGLE `useLiveQuery` over three Dexie tables — `globalGlossary`,
 * `collections`, `collectionEntries` — and memoizes `buildCrossRefIndex(...)`
 * on the aggregated snapshot. Per ADR-0021, cross-refs are derived at render
 * time; nothing is persisted.
 *
 * `userPreferences` is *intentionally not subscribed* — settings writes (e.g.
 * translation-context toggles) must not trigger a re-render cascade in
 * dictionary list rows. Verified at unit level by asserting exactly one
 * `useLiveQuery` call (see `useCrossRefIndex.test.ts`).
 *
 * Returns `null` until the first emit resolves; the FR-002 ≤100ms target is
 * delivered structurally by Dexie's livequery — once the underlying table
 * writes commit, the next render returns a freshly built index.
 */

"use client";

import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { GlossaryEntry } from "@papia/text-core";
import {
  db,
  type Collection,
  type CollectionEntry,
  type WordCorrection,
} from "@/lib/storage/db";
import {
  buildCrossRefIndex,
  type CrossRefIndex,
} from "@/lib/dictionary/cross-ref";

interface CrossRefSnapshot {
  glossary: GlossaryEntry[];
  collections: Collection[];
  entries: CollectionEntry[];
  corrections: WordCorrection[];
}

export function useCrossRefIndex(): CrossRefIndex | null {
  const snapshot = useLiveQuery<CrossRefSnapshot>(async () => {
    // wordCorrections is included so the glossary→dictionary side honors
    // renames (FR-003 symmetry under WordCorrection.corrections.word).
    const [glossary, collections, entries, corrections] = await Promise.all([
      db.globalGlossary.toArray(),
      db.collections.toArray(),
      db.collectionEntries.toArray(),
      db.wordCorrections.toArray(),
    ]);
    return { glossary, collections, entries, corrections };
  }, []);

  return useMemo(() => {
    if (!snapshot) return null;
    return buildCrossRefIndex(
      snapshot.glossary,
      snapshot.collections,
      snapshot.entries,
      snapshot.corrections
    );
  }, [snapshot]);
}
