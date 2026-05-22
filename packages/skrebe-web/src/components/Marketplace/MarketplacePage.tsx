/**
 * MarketplacePage — `/marketplace` route shell (spec-043 T-10, FR-002, FR-002b).
 *
 * Composes Wave 2's read-only marketplace surface:
 *   - useCatalog (T-09) for the index, with loading / error / stale states
 *   - PresetCard (T-11) grid
 *   - PresetSearchBar + DomainFilterChips + DialectFilterChips (T-12) with
 *     URL-synced state via `useSearchParams`
 *   - PresetDetail (T-13) bottom sheet / side panel
 *
 * Install flow (T-14 / T-15) is Wave 3 — the marketplace renders the install
 * STATE here but no install action lives in this file.
 */

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Store, AlertTriangle, Link as LinkIcon } from "lucide-react";
import { DEFAULT_CATALOG_URL, type IndexEntry } from "@papia/text-core";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/Button";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useCatalog } from "@/hooks/useCatalog";
import { useInstalledPresets } from "@/hooks/useInstalledPresets";
import { useMarketplaceOnboarding } from "@/hooks/useMarketplaceOnboarding";
import { settingsService } from "@/services/settingsService";
import { RefreshButton } from "./RefreshButton";
import { PresetCard } from "./PresetCard";
import { PresetSearchBar } from "./PresetSearchBar";
import { DomainFilterChips, DialectFilterChips } from "./DomainFilterChips";
import { PresetDetail } from "./PresetDetail";

interface MarketplaceFilters {
  query: string;
  domains: string[];
  dialects: string[];
  installedOnly: boolean;
}

function readFilters(params: URLSearchParams): MarketplaceFilters {
  return {
    query: params.get("q") ?? "",
    domains:
      params
        .get("domain")
        ?.split(",")
        .map((s) => s.trim())
        .filter(Boolean) ?? [],
    dialects:
      params
        .get("dialect")
        ?.split(",")
        .map((s) => s.trim())
        .filter(Boolean) ?? [],
    installedOnly: params.get("installed") === "true",
  };
}

function writeFilters(filters: MarketplaceFilters): URLSearchParams {
  const next = new URLSearchParams();
  if (filters.query) next.set("q", filters.query);
  if (filters.domains.length > 0) next.set("domain", filters.domains.join(","));
  if (filters.dialects.length > 0)
    next.set("dialect", filters.dialects.join(","));
  if (filters.installedOnly) next.set("installed", "true");
  return next;
}

function matchesQuery(entry: IndexEntry, q: string): boolean {
  if (!q) return true;
  const needle = q.toLowerCase();
  if (entry.name.toLowerCase().includes(needle)) return true;
  if (entry.nameKriolu?.toLowerCase().includes(needle)) return true;
  if (entry.description.toLowerCase().includes(needle)) return true;
  if (entry.tags.some((t) => t.toLowerCase().includes(needle))) return true;
  return false;
}

export function MarketplacePage(): React.ReactNode {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isMobile = useIsMobile();

  // FR-001 / T-21: hydrate the user's chosen catalog URL from Dexie before
  // kicking off the network fetch. `null` means "not yet loaded" — we render
  // the loading skeleton during that one-frame window so we don't briefly
  // request DEFAULT_CATALOG_URL and then re-request the override.
  const [catalogUrl, setCatalogUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = await settingsService.getCatalogUrl();
      if (cancelled) return;
      setCatalogUrl(stored);
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const isCustomCatalog =
    catalogUrl !== null && catalogUrl !== DEFAULT_CATALOG_URL;

  const { catalog, isLoading, isStale, error, refetch } = useCatalog(
    catalogUrl ?? DEFAULT_CATALOG_URL
  );
  const { byId: installedById } = useInstalledPresets();
  const { onboardedAt } = useMarketplaceOnboarding();

  // First-run onboarding gate (spec-043 T-20). Redirect to the onboarding
  // route the first time we land here with a viable catalog. We wait for
  // both signals — `onboardedAt === null` (Dexie answered: never onboarded)
  // and `catalog` populated with at least one preset — so we don't bounce
  // empty / cold-cache catalogs into a useless onboarding flow.
  useEffect(() => {
    if (onboardedAt !== null) return;
    if (!catalog || catalog.presets.length === 0) return;
    router.replace("/marketplace/onboarding");
  }, [onboardedAt, catalog, router]);

  const filters = useMemo(
    () => readFilters(searchParams ?? new URLSearchParams()),
    [searchParams]
  );

  const setFilters = useCallback(
    (next: MarketplaceFilters): void => {
      const params = writeFilters(next);
      const queryString = params.toString();
      router.replace(
        queryString ? `/marketplace?${queryString}` : "/marketplace"
      );
    },
    [router]
  );

  const [selectedEntry, setSelectedEntry] = useState<IndexEntry | null>(null);

  const dialectsInCatalog = useMemo(() => {
    if (!catalog) return [];
    const set = new Set<string>();
    for (const p of catalog.presets) {
      for (const d of p.dialects) set.add(d);
    }
    return Array.from(set).sort();
  }, [catalog]);

  const displayedPresets = useMemo(() => {
    if (!catalog) return [];
    return catalog.presets.filter((entry) => {
      if (!matchesQuery(entry, filters.query)) return false;
      if (filters.domains.length > 0 && !filters.domains.includes(entry.domain))
        return false;
      if (
        filters.dialects.length > 0 &&
        !entry.dialects.some((d) => filters.dialects.includes(d))
      )
        return false;
      if (filters.installedOnly && !installedById.has(entry.id)) return false;
      return true;
    });
  }, [catalog, filters, installedById]);

  // Featured presets first (within the filtered set), then everything else.
  const orderedPresets = useMemo(() => {
    const featured = displayedPresets.filter((p) => p.featured);
    const rest = displayedPresets.filter((p) => !p.featured);
    return { featured, rest };
  }, [displayedPresets]);

  // Close detail on Esc handled inside PresetDetail. We just track open state.
  const handleOpenDetail = useCallback((entry: IndexEntry): void => {
    setSelectedEntry(entry);
  }, []);
  const handleCloseDetail = useCallback((): void => {
    setSelectedEntry(null);
  }, []);

  // Returning focus to the previously-active card after close is handled by
  // PresetDetail's focus-restore. (The card is a `[role=button]` so DOM focus
  // alone restores it visually.)
  useEffect(() => {
    if (!selectedEntry) return;
    // Block background tab focus by setting aria-hidden? Skip — overlay
    // dialog has aria-modal which assistive tech honors.
  }, [selectedEntry]);

  const totalCatalogCount = catalog?.presets.length ?? 0;
  const visibleCount = displayedPresets.length;
  const hasAnyFilter =
    filters.query.length > 0 ||
    filters.domains.length > 0 ||
    filters.dialects.length > 0 ||
    filters.installedOnly;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        title="Marketplace"
        icon={<Store className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-2">
            {isCustomCatalog && (
              <span
                role="status"
                aria-label="Using a custom catalog URL"
                title={catalogUrl ?? undefined}
                className="inline-flex items-center gap-1 rounded-full border border-warning/40 bg-warning/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-warning uppercase"
              >
                <LinkIcon className="h-3 w-3" aria-hidden="true" />
                Custom catalog
              </span>
            )}
            <RefreshButton onRefresh={refetch} />
          </div>
        }
      />

      <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6">
        {/* Stale banner */}
        {isStale && catalog && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground"
          >
            <AlertTriangle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium">Showing cached catalog</p>
              <p className="text-foreground-muted">
                Couldn&apos;t reach the catalog server. Tap Refresh to try
                again.
              </p>
            </div>
          </div>
        )}

        {/* Controls (sticky) */}
        <div className="sticky top-14 z-10 -mx-4 mb-4 space-y-3 bg-background px-4 pb-3 sm:-mx-6 sm:px-6">
          <div className="flex items-center gap-2">
            <PresetSearchBar
              value={filters.query}
              onChange={(query) => setFilters({ ...filters, query })}
              isMobile={isMobile}
            />
            <label className="ml-auto flex shrink-0 items-center gap-1.5 text-xs text-foreground-muted">
              <input
                type="checkbox"
                checked={filters.installedOnly}
                onChange={(e) =>
                  setFilters({ ...filters, installedOnly: e.target.checked })
                }
                className="rounded border-border"
                aria-label="Show installed only"
              />
              Installed only
            </label>
          </div>

          {catalog && catalog.domains.length > 0 && (
            <DomainFilterChips
              domains={catalog.domains}
              selected={filters.domains}
              onChange={(domains) => setFilters({ ...filters, domains })}
              isMobile={isMobile}
            />
          )}

          {dialectsInCatalog.length > 0 && (
            <DialectFilterChips
              dialects={dialectsInCatalog}
              selected={filters.dialects}
              onChange={(dialects) => setFilters({ ...filters, dialects })}
              isMobile={isMobile}
            />
          )}

          {catalog && (
            <p className="text-[11px] text-foreground-faint">
              Showing {visibleCount.toLocaleString()} of{" "}
              {totalCatalogCount.toLocaleString()} preset
              {totalCatalogCount === 1 ? "" : "s"}
            </p>
          )}
        </div>

        {/* Body */}
        {isLoading && !catalog && <SkeletonGrid />}
        {error && !catalog && (
          <ErrorState message={error.message} onRetry={refetch} />
        )}
        {catalog && totalCatalogCount === 0 && <EmptyCatalogState />}
        {catalog && totalCatalogCount > 0 && visibleCount === 0 && (
          <EmptyFilteredState
            hasFilters={hasAnyFilter}
            onClear={() =>
              setFilters({
                query: "",
                domains: [],
                dialects: [],
                installedOnly: false,
              })
            }
          />
        )}

        {catalog && visibleCount > 0 && (
          <>
            {orderedPresets.featured.length > 0 && (
              <section className="mb-6">
                <h2 className="mb-2 text-xs font-semibold tracking-wide text-foreground-muted uppercase">
                  Recommended
                </h2>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {orderedPresets.featured.map((entry) => (
                    <PresetCard
                      key={entry.id}
                      entry={entry}
                      installed={installedById.get(entry.id)}
                      onOpen={handleOpenDetail}
                    />
                  ))}
                </div>
              </section>
            )}
            {orderedPresets.rest.length > 0 && (
              <section>
                {orderedPresets.featured.length > 0 && (
                  <h2 className="mb-2 text-xs font-semibold tracking-wide text-foreground-muted uppercase">
                    All presets
                  </h2>
                )}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {orderedPresets.rest.map((entry) => (
                    <PresetCard
                      key={entry.id}
                      entry={entry}
                      installed={installedById.get(entry.id)}
                      onOpen={handleOpenDetail}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <PresetDetail
        open={selectedEntry !== null}
        entry={selectedEntry}
        installed={
          selectedEntry ? installedById.get(selectedEntry.id) : undefined
        }
        onClose={handleCloseDetail}
        isMobile={isMobile}
      />
    </div>
  );
}

function SkeletonGrid(): React.ReactNode {
  return (
    <div
      className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Loading catalog"
    >
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="h-44 animate-pulse rounded-lg border border-border bg-background-secondary"
        />
      ))}
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => Promise<void>;
}): React.ReactNode {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-lg border border-destructive/40 bg-destructive/5 px-6 py-12 text-center"
    >
      <h2 className="text-sm font-semibold text-foreground">
        Couldn&apos;t reach the catalog
      </h2>
      <p className="mt-1 max-w-md text-xs text-foreground-muted">{message}</p>
      <Button
        variant="primary"
        size="sm"
        className="mt-4"
        onClick={() => void onRetry()}
      >
        Try again
      </Button>
    </div>
  );
}

function EmptyCatalogState(): React.ReactNode {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-background-secondary px-6 py-12 text-center">
      <h2 className="text-sm font-semibold text-foreground">
        The catalog is empty
      </h2>
      <p className="mt-1 max-w-md text-xs text-foreground-muted">
        No presets are available from this catalog yet. You can contribute one
        by opening a pull request against{" "}
        <a
          href="https://github.com/deznode/papia-presets"
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline"
        >
          deznode/papia-presets
        </a>
        .
      </p>
    </div>
  );
}

function EmptyFilteredState({
  hasFilters,
  onClear,
}: {
  hasFilters: boolean;
  onClear: () => void;
}): React.ReactNode {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-background-secondary px-6 py-12 text-center">
      <h2 className="text-sm font-semibold text-foreground">
        No presets match your filters
      </h2>
      <p className="mt-1 max-w-md text-xs text-foreground-muted">
        Try a different search term or remove some filter chips.
      </p>
      {hasFilters && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-4"
          onClick={onClear}
        >
          Clear filters
        </Button>
      )}
    </div>
  );
}
