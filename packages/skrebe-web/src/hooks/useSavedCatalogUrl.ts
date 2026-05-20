/**
 * useSavedCatalogUrl — reads the user's chosen marketplace catalog URL from
 * Dexie via `settingsService.getCatalogUrl()` and returns it for downstream
 * hooks (`useCatalog`, `useAvailableUpdates`).
 *
 * Returns `DEFAULT_CATALOG_URL` synchronously on first render so callers can
 * unconditionally pass the value through — once the Dexie read settles, the
 * returned URL flips to the stored override (if any) and consumers re-render.
 *
 * Centralizing the read here means nav-level components (Sidebar, MobileTabBar,
 * NavLinks, UserMenu — all of which render update badges via
 * `useAvailableUpdates`) and the marketplace page agree on which catalog the
 * version comparison runs against. Without this, badges would silently compare
 * installed versions against `DEFAULT_CATALOG_URL` while the marketplace
 * listing shows entries from the user's custom catalog — producing false
 * positives and false negatives whenever the two catalogs disagree.
 */

"use client";

import { useEffect, useState } from "react";
import { DEFAULT_CATALOG_URL } from "@papia/text-core";
import { settingsService } from "@/services/settingsService";

export function useSavedCatalogUrl(): string {
  const [url, setUrl] = useState<string>(DEFAULT_CATALOG_URL);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = await settingsService.getCatalogUrl();
      if (cancelled) return;
      setUrl(stored);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return url;
}
