/**
 * CatalogCacheService — TTL-aware cache for catalog index responses
 * (spec-043 T-07, FR-001).
 *
 * Mirrors the `WordCorrectionService` shape (const-object, async methods,
 * MarketplaceError funnel). The cache is keyed by URL so users who
 * override the default catalog in Settings → Advanced (FR-013) keep
 * separate cache entries per catalog source.
 *
 * Staleness vs absence are surfaced distinctly:
 *   - `null`  — no entry for this URL; caller must fetch.
 *   - `stale: false` — fresh entry, can be returned without refetch.
 *   - `stale: true`  — entry is older than `CATALOG_CACHE_TTL_MS`; the
 *                      `useCatalog` hook (T-09) tries a fresh fetch
 *                      first but falls back to this stale value when
 *                      the network is offline.
 */

import {
  CATALOG_CACHE_TTL_MS,
  MarketplaceError,
  type CatalogIndex,
} from "@papia/text-core";
import { db, type CatalogCacheEntry } from "./db";

/**
 * Result returned by `get()` when an entry exists. `stale` is a derived
 * boolean — easier for callers to branch on than re-computing the TTL
 * threshold at every site.
 */
export interface CatalogCacheLookup {
  index: CatalogIndex;
  fetchedAt: number;
  stale: boolean;
}

/**
 * Service for managing the `catalogCache` Dexie table.
 *
 * Failures wrap the underlying IDB error in a `MarketplaceError` so the
 * UI's error-handling sites see the same typed-error family as catalog
 * fetch and validation failures.
 */
export const CatalogCacheService = {
  /**
   * Look up the cache entry for `url`. Returns `null` when no entry
   * exists; otherwise the stored index, its write timestamp, and a
   * derived `stale` flag.
   */
  async get(url: string): Promise<CatalogCacheLookup | null> {
    try {
      const entry = await db.catalogCache.get(url);
      if (!entry) return null;
      return {
        index: entry.index,
        fetchedAt: entry.fetchedAt,
        stale: Date.now() - entry.fetchedAt > CATALOG_CACHE_TTL_MS,
      };
    } catch (cause) {
      throw new MarketplaceError(
        `failed to read catalog cache for ${JSON.stringify(url)}`,
        { cause }
      );
    }
  },

  /**
   * Persist a fresh catalog index. Stamps `fetchedAt = Date.now()` so
   * the TTL check is anchored to write time, not fetch time.
   */
  async set(url: string, index: CatalogIndex): Promise<void> {
    try {
      const entry: CatalogCacheEntry = {
        url,
        index,
        fetchedAt: Date.now(),
      };
      await db.catalogCache.put(entry);
    } catch (cause) {
      throw new MarketplaceError(
        `failed to write catalog cache for ${JSON.stringify(url)}`,
        { cause }
      );
    }
  },

  /**
   * Clear one entry (when `url` is provided) or the entire table (when
   * called without arguments). The "clear all" form powers the Settings
   * → Advanced "Reset catalog cache" affordance.
   */
  async clear(url?: string): Promise<void> {
    try {
      if (url === undefined) {
        await db.catalogCache.clear();
      } else {
        await db.catalogCache.delete(url);
      }
    } catch (cause) {
      throw new MarketplaceError(
        url === undefined
          ? `failed to clear catalog cache`
          : `failed to clear catalog cache for ${JSON.stringify(url)}`,
        { cause }
      );
    }
  },
};
