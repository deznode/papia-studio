/**
 * settingsService — async, Dexie-backed marketplace settings surface
 * (spec-043 T-16, T-20). Lives in IndexedDB via `userPreferencesService` so
 * mutations trigger `useLiveQuery` re-fire — that's what makes
 * `useEffectiveGlossary` recompute on reorder (FR-008b).
 *
 * Wave 5/6 tasks extend it: T-20 adds `marketplaceOnboardedAt`, T-21 will add
 * `catalogUrl`. Keep each setting as its own getter/setter to make the
 * contract explicit at the call-site.
 */

import { userPreferencesService } from "@/lib/storage/user-preferences";

const KEYS = {
  presetPriorityOrder: "presetPriorityOrder",
  marketplaceOnboardedAt: "marketplaceOnboardedAt",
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

  /**
   * Returns the epoch-ms timestamp when the user completed (or skipped)
   * marketplace onboarding, or `null` when they have not yet seen it.
   * Drives the one-time onboarding redirect on `/marketplace` (T-20).
   */
  async getMarketplaceOnboardedAt(): Promise<number | null> {
    const stored = await userPreferencesService.get<number>(
      KEYS.marketplaceOnboardedAt
    );
    return typeof stored === "number" ? stored : null;
  },

  /**
   * Record onboarding completion. Pass `Date.now()` after Skip or Continue;
   * pass `null` from Settings → "Re-run marketplace onboarding" to clear the
   * flag so the gate re-fires on the next `/marketplace` visit.
   */
  async setMarketplaceOnboardedAt(at: number | null): Promise<void> {
    if (at === null) {
      await userPreferencesService.delete(KEYS.marketplaceOnboardedAt);
      return;
    }
    await userPreferencesService.set<number>(KEYS.marketplaceOnboardedAt, at);
  },
};
