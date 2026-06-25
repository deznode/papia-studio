/**
 * useTranslationMemory — live view of stored Translation Memory entries (spec 057, G7).
 *
 * A single `useLiveQuery` over the whole `translationMemory` table, ordered
 * `updatedAt` descending (the design's sort). Mirrors `useCrossRefIndex`:
 * Dexie's live-query re-emits on any TM write (approve / delete / clear), so the
 * panel's list, count badges, and "matches" region all stay reactive without a
 * manual refetch.
 *
 * Scope (Global vs This document) and search are deliberately **not** handled
 * here — they are session-local, in-memory filters owned by the panel. Loading
 * the full table once (per spec G8: `getAll()` is acceptable at current corpus
 * sizes) keeps a single subscription and avoids re-subscribing on every scope
 * toggle. `count` is the global total that drives the activity-strip / mobile
 * tab badges.
 */

"use client";

import { useCallback, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { TMEntry } from "@papia/text-core";

import { db } from "@/lib/storage/db";
import { TranslationMemoryService } from "@/lib/storage/translation-memory";

export interface UseTranslationMemoryResult {
  /** All stored entries, most-recently-updated first. Stable empty array until first emit. */
  entries: TMEntry[];
  /** Global total (drives the strip + mobile badges). */
  count: number;
  /** Remove a single entry; the live-query re-emits the new list. */
  deleteEntry: (id: string) => Promise<void>;
  /** Remove every entry; the live-query collapses the panel to its onboarding state. */
  clearAll: () => Promise<void>;
}

/** Shared stable reference so consumers don't see a new array before the first emit. */
const EMPTY: TMEntry[] = [];

export function useTranslationMemory(): UseTranslationMemoryResult {
  const entries =
    useLiveQuery(
      () => db.translationMemory.orderBy("updatedAt").reverse().toArray(),
      []
    ) ?? EMPTY;

  const deleteEntry = useCallback(async (id: string) => {
    await TranslationMemoryService.delete(id);
  }, []);

  const clearAll = useCallback(async () => {
    await TranslationMemoryService.clearAll();
  }, []);

  return useMemo(
    () => ({ entries, count: entries.length, deleteEntry, clearAll }),
    [entries, deleteEntry, clearAll]
  );
}
