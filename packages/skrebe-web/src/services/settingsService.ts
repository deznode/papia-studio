/**
 * settingsService — async, Dexie-backed marketplace settings surface
 * (spec-043 T-16). Lives in IndexedDB via `userPreferencesService` so
 * mutations trigger `useLiveQuery` re-fire — that's what makes
 * `useEffectiveGlossary` recompute on reorder (FR-008b).
 *
 * Today the surface is intentionally minimal: just `presetPriorityOrder`.
 * Wave 5/6 tasks extend it with `marketplaceOnboardedAt` (T-20) and
 * `catalogUrl` (T-21). Keep each setting as its own getter/setter to make
 * the contract explicit at the call-site.
 */

import { userPreferencesService } from "@/lib/storage/user-preferences";

const KEYS = {
  presetPriorityOrder: "presetPriorityOrder",
} as const;

export const settingsService = {
  /**
   * Returns the user-chosen preset priority order (highest priority first).
   * Empty array when unset → consumers fall back to last-installed-wins.
   */
  async getPresetPriorityOrder(): Promise<string[]> {
    const stored = await userPreferencesService.get<string[]>(
      KEYS.presetPriorityOrder
    );
    return Array.isArray(stored) ? stored : [];
  },

  /**
   * Persist a new priority order. Pass `[]` to revert to last-installed-wins.
   */
  async setPresetPriorityOrder(order: string[]): Promise<void> {
    await userPreferencesService.set<string[]>(KEYS.presetPriorityOrder, order);
  },
};
