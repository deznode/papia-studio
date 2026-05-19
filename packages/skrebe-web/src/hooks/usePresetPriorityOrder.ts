/**
 * usePresetPriorityOrder — reactive read of `settingsService.presetPriorityOrder`
 * (spec-043 T-16, supports FR-008b).
 *
 * Backed by Dexie's `userPreferences` table, so writes via
 * `settingsService.setPresetPriorityOrder()` (T-23's PresetPriorityList UI)
 * propagate to every consumer through `useLiveQuery` — no manual refresh.
 *
 * Returns `[]` while Dexie is initialising so callers can treat the result
 * as always-defined and fall back to last-installed-wins.
 */

"use client";

import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { settingsService } from "@/services/settingsService";

export function usePresetPriorityOrder(): string[] {
  const result = useLiveQuery(
    () => settingsService.getPresetPriorityOrder(),
    []
  );
  return useMemo<string[]>(() => result ?? [], [result]);
}
