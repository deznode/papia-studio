/**
 * settingsService — async, Dexie-backed marketplace settings surface
 * (spec-043 T-16, T-20, T-21). Lives in IndexedDB via `userPreferencesService`
 * so mutations trigger `useLiveQuery` re-fire — that's what makes
 * `useEffectiveGlossary` recompute on reorder (FR-008b).
 *
 * Wave 5/6 settings: `marketplaceOnboardedAt` (T-20) gates the one-time
 * onboarding redirect; `catalogUrl` (T-21) lets advanced users point Skrebe
 * at a forked catalog index. Keep each setting as its own getter/setter to
 * make the contract explicit at the call-site.
 */

import { DEFAULT_CATALOG_URL } from "@papia/text-core";
import { userPreferencesService } from "@/lib/storage/user-preferences";

const KEYS = {
  presetPriorityOrder: "presetPriorityOrder",
  marketplaceOnboardedAt: "marketplaceOnboardedAt",
  catalogUrl: "catalogUrl",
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

  /**
   * Returns the user-chosen catalog URL, or `DEFAULT_CATALOG_URL` when unset
   * or stored as a non-string (defensive against legacy / corrupt rows).
   * Consumers (MarketplacePage, useCatalog) pass this into `fetchIndex`.
   */
  async getCatalogUrl(): Promise<string> {
    const stored = await userPreferencesService.get<string>(KEYS.catalogUrl);
    return typeof stored === "string" && stored.length > 0
      ? stored
      : DEFAULT_CATALOG_URL;
  },

  /**
   * Persist a new catalog URL. The "Reset to default" path persists
   * `DEFAULT_CATALOG_URL` explicitly (rather than deleting the row) so the
   * stored value always round-trips cleanly through `getCatalogUrl`.
   * Schema-version validation of the URL lives at the call-site (Settings →
   * Advanced); keep the storage layer pure.
   */
  async setCatalogUrl(url: string): Promise<void> {
    await userPreferencesService.set<string>(KEYS.catalogUrl, url);
  },
};
