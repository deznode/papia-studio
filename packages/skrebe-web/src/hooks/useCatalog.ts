/**
 * useCatalog — reactive marketplace catalog hook (spec-043 T-09, FR-001).
 *
 * Network-first with cache fallback:
 *   1. On mount (and when `url` changes), fire `fetchIndex(url)`.
 *   2. On success: persist to `CatalogCacheService`, return `{ catalog, isStale: false }`.
 *   3. On failure: read the cache. If an entry exists, return `{ catalog, isStale: true }`.
 *      If no cache entry exists, surface the original fetch error.
 *
 * `refetch()` re-runs the same flow — it always tries the network first and only
 * falls back to cache when the network fails. (Bypassing cache means *bypassing the
 * cache-first short-circuit*, not "ignore cache entirely". On fetch failure the
 * cached value is still the right thing to show.)
 *
 * The hook is SSR-safe: no top-level fetch, all I/O lives inside `useEffect`.
 */

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CatalogUnavailableError,
  DEFAULT_CATALOG_URL,
  fetchIndex,
  type CatalogIndex,
} from "@papia/text-core";
import { CatalogCacheService } from "@/lib/storage/catalog-cache";

export interface UseCatalogResult {
  /** Latest catalog (fresh or cached fallback). `null` while loading or on hard failure. */
  catalog: CatalogIndex | null;
  /** `true` while a network fetch is in flight. */
  isLoading: boolean;
  /**
   * `true` when the returned `catalog` came from the local cache because the
   * network fetch failed (or returned an error the client couldn't handle).
   */
  isStale: boolean;
  /**
   * The fetch error when BOTH the network fetch failed AND no cached entry
   * exists to fall back to. `null` otherwise — including when we successfully
   * fell back to a stale cache after a network failure.
   */
  error: Error | null;
  /** Force a fresh fetch. Same fall-back-to-cache-on-failure semantics as mount. */
  refetch: () => Promise<void>;
}

/**
 * Subscribe to the marketplace catalog at `url`.
 *
 * @param url - Catalog URL. Defaults to `DEFAULT_CATALOG_URL` (the canonical
 *   `papia-presets` index). When Wave 6 T-21 lands `SettingsService.catalogUrl`,
 *   the marketplace page will pass that value here.
 */
export function useCatalog(
  url: string = DEFAULT_CATALOG_URL
): UseCatalogResult {
  const [catalog, setCatalog] = useState<CatalogIndex | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStale, setIsStale] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Track the latest invocation so a stale in-flight fetch can't overwrite a
  // newer one's result (URL change, rapid refetch). React StrictMode also
  // double-invokes mount effects in dev, which this guard handles cleanly.
  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const runFetch = useCallback(async (): Promise<void> => {
    const requestId = ++requestIdRef.current;
    if (mountedRef.current) {
      setIsLoading(true);
      setError(null);
    }

    let fresh: CatalogIndex | null = null;
    let fetchErr: Error | null = null;
    try {
      fresh = await fetchIndex(url);
    } catch (e) {
      fetchErr =
        e instanceof Error
          ? e
          : new CatalogUnavailableError(`catalog fetch failed for ${url}`, {
              cause: e,
            });
    }

    // A newer request started — discard this result silently.
    if (requestId !== requestIdRef.current || !mountedRef.current) return;

    if (fresh !== null) {
      try {
        await CatalogCacheService.set(url, fresh);
      } catch {
        // Cache write failures are non-fatal: the user still gets a fresh
        // catalog this session; subsequent loads just won't have a fallback.
      }
      if (requestId !== requestIdRef.current || !mountedRef.current) return;
      setCatalog(fresh);
      setIsStale(false);
      setError(null);
      setIsLoading(false);
      return;
    }

    // Fetch failed — try cache fallback.
    let cached: Awaited<ReturnType<typeof CatalogCacheService.get>> = null;
    try {
      cached = await CatalogCacheService.get(url);
    } catch {
      // Cache read failure surfaces the underlying fetch error below.
    }

    if (requestId !== requestIdRef.current || !mountedRef.current) return;

    if (cached) {
      setCatalog(cached.index);
      setIsStale(true);
      setError(null);
      setIsLoading(false);
      return;
    }

    setCatalog(null);
    setIsStale(false);
    setError(fetchErr);
    setIsLoading(false);
  }, [url]);

  // Kick off the initial fetch on mount and whenever `url` changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncs catalog state to the external `url` parameter; the fetch is the side effect this hook owns
    void runFetch();
  }, [runFetch]);

  const refetch = useCallback(async (): Promise<void> => {
    await runFetch();
  }, [runFetch]);

  return { catalog, isLoading, isStale, error, refetch };
}
