/**
 * useAvailableUpdates — cross-reference installed presets against the live
 * catalog and surface rows that have a newer `latestVersion` available
 * (spec-043 T-19, FR-006).
 *
 * Composes `useInstalledPresets()` (Dexie) + `useCatalog()` (network-first
 * with cache fallback). Returns one row per *installed* preset; the row
 * carries the catalog `IndexEntry` (or `null` if the preset has been pulled
 * from the catalog) and a `hasUpdate` flag derived from semver comparison
 * via text-core's `hasUpdate(installed, latest)`.
 *
 * The hook is read-only — invoking an update is the caller's job (open
 * UpdateDialog → confirm → InstallButton's existing install flow runs
 * the upsert).
 *
 * Performance: O(installed × catalog) per render is fine — typical user
 * has < 20 presets installed and the catalog has < 100 entries (FR-001
 * caps catalog payload at MAX_INDEX_BYTES). A `Map` keyed by id keeps it
 * O(installed + catalog) in practice.
 */

"use client";

import { useMemo } from "react";
import {
  hasUpdate as semverHasUpdate,
  type IndexEntry,
  type InstalledPreset,
} from "@papia/text-core";
import { useCatalog } from "./useCatalog";
import { useInstalledPresets } from "./useInstalledPresets";

/**
 * One row per installed preset. `catalogEntry` is `null` if the preset is
 * installed locally but no longer appears in the catalog (catalog removal
 * or network failure with no cached fallback). `hasUpdate` is `false` in
 * that case — we don't know what version "latest" is.
 */
export interface AvailableUpdateRow {
  installed: InstalledPreset;
  catalogEntry: IndexEntry | null;
  hasUpdate: boolean;
}

export interface UseAvailableUpdatesResult {
  /** One entry per installed preset (regardless of update availability). */
  rows: AvailableUpdateRow[];
  /** Just the rows whose `hasUpdate === true`. Convenience for the badge. */
  updates: AvailableUpdateRow[];
  /** Count of available updates. Drives the nav badge (T-21 reads this). */
  count: number;
  /** `true` while either Dexie or the catalog fetch is still settling. */
  isLoading: boolean;
}

/**
 * Subscribe to the set of presets that have newer versions available in the
 * catalog. Returns an empty result during initial load so the caller can
 * render unconditionally without null-checks.
 *
 * @param catalogUrl - Optional override; defaults to the canonical catalog
 *   URL via `useCatalog()`. Nav-level callers (Sidebar, MobileTabBar,
 *   NavLinks, UserMenu) should pass `useSavedCatalogUrl()` so the badge
 *   count tracks the same catalog the marketplace listing reads from.
 */
export function useAvailableUpdates(
  catalogUrl?: string
): UseAvailableUpdatesResult {
  const { installed, isLoading: installedLoading } = useInstalledPresets();
  const { catalog, isLoading: catalogLoading } = useCatalog(catalogUrl);

  return useMemo<UseAvailableUpdatesResult>(() => {
    // Build an id-indexed view of catalog presets once per catalog change so
    // the per-installed-preset lookup is O(1). `catalog` is `null` while
    // loading or on hard failure with no cache — treat that as "no catalog
    // data" (every row gets `catalogEntry: null, hasUpdate: false`).
    const byId = new Map<string, IndexEntry>();
    if (catalog) {
      for (const entry of catalog.presets) {
        byId.set(entry.id, entry);
      }
    }

    const rows: AvailableUpdateRow[] = installed.map((p) => {
      const catalogEntry = byId.get(p.id) ?? null;
      return {
        installed: p,
        catalogEntry,
        hasUpdate:
          catalogEntry !== null &&
          semverHasUpdate(p.installedVersion, catalogEntry.latestVersion),
      };
    });

    const updates = rows.filter((r) => r.hasUpdate);
    return {
      rows,
      updates,
      count: updates.length,
      isLoading: installedLoading || catalogLoading,
    };
  }, [installed, catalog, installedLoading, catalogLoading]);
}
