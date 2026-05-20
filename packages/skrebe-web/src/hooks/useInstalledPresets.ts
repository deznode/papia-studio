/**
 * useInstalledPresets — reactive list of installed marketplace presets
 * (spec-043, supports T-11 install-state derivation and T-19 update detection).
 *
 * Thin `useLiveQuery` over `db.installedPresets`. Returns an empty array while
 * Dexie initializes so consumers can treat the result as always-defined.
 *
 * Also returns a `Map<id, InstalledPreset>` view for O(1) lookups in card
 * lists — cheaper than calling `Array.find` for every preset in the catalog.
 */

"use client";

import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { InstalledPreset } from "@papia/text-core";
import { db } from "@/lib/storage/db";

export interface UseInstalledPresetsResult {
  installed: InstalledPreset[];
  byId: Map<string, InstalledPreset>;
  isLoading: boolean;
}

export function useInstalledPresets(): UseInstalledPresetsResult {
  const result = useLiveQuery(async () => {
    return db.installedPresets.orderBy("installedAt").toArray();
  }, []);

  const installed = useMemo<InstalledPreset[]>(() => result ?? [], [result]);
  const isLoading = result === undefined;

  const byId = useMemo(() => {
    const m = new Map<string, InstalledPreset>();
    for (const p of installed) m.set(p.id, p);
    return m;
  }, [installed]);

  return { installed, byId, isLoading };
}
