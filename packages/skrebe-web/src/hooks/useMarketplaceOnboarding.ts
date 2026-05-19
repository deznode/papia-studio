/**
 * useMarketplaceOnboarding — reactive read of
 * `settingsService.marketplaceOnboardedAt` (spec-043 T-20).
 *
 * Backed by Dexie's `userPreferences` table via `useLiveQuery`, so the
 * marketplace page picks up a clear from Settings without remounting.
 *
 * Returns `undefined` while Dexie initialises so the gating logic can
 * distinguish "not yet known" from "explicitly unset" (`null`). That
 * matters: we must NOT redirect to onboarding during the initial query
 * window, otherwise we'd flash the onboarding page for already-onboarded
 * users on every visit.
 */

"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { settingsService } from "@/services/settingsService";

export interface UseMarketplaceOnboardingResult {
  /**
   * `null` → user has not completed onboarding (gate is open).
   * `number` → epoch-ms of the Skip/Continue moment.
   * `undefined` → still loading from Dexie; consumers should wait.
   */
  onboardedAt: number | null | undefined;
  isLoading: boolean;
}

export function useMarketplaceOnboarding(): UseMarketplaceOnboardingResult {
  const result = useLiveQuery(
    () => settingsService.getMarketplaceOnboardedAt(),
    []
  );
  return {
    onboardedAt: result,
    isLoading: result === undefined,
  };
}
