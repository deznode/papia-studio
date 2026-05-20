/**
 * Marketplace onboarding — first-run domain picker (spec-043 T-20, FR-006).
 *
 * Flow:
 *   1. Show domains derived from the live catalog as multi-select chips.
 *   2. On Continue: install the featured preset for each selected domain
 *      (one per domain, sequential to keep error reporting tractable).
 *   3. On success: list "more presets available" deep-links + flag any
 *      selected domain with zero featured presets as a non-blocking note.
 *   4. Skip and Continue both stamp `marketplaceOnboardedAt = Date.now()`
 *      so the gate on `/marketplace` won't redirect us back here.
 *
 * Layout:
 *   - Domain chips: 2-col grid on mobile, 4-col on desktop.
 *   - Action bar: stacked + full-width on mobile, side-by-side equal-weight
 *     on desktop.
 *
 * Entry point: `/marketplace` redirects here on first visit when
 * `marketplaceOnboardedAt` is `null` AND the catalog has presets. Direct
 * navigation to `/marketplace/onboarding` always works (e.g. via the
 * Settings "Re-run marketplace onboarding" action that clears the flag).
 */

"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Store, Sparkles, AlertTriangle, Check } from "lucide-react";
import { DEFAULT_CATALOG_URL, type IndexEntry } from "@papia/text-core";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useCatalog } from "@/hooks/useCatalog";
import { useIsMobile } from "@/hooks/useIsMobile";
import { installPreset } from "@/services/installFlow";
import { settingsService } from "@/services/settingsService";
import { cn } from "@/lib/utils";

interface DomainSummary {
  domain: string;
  featured: IndexEntry | null;
  /** Non-featured presets still browseable in `/marketplace?domain=<d>`. */
  additionalCount: number;
}

interface DomainOutcome {
  domain: string;
  installedName?: string;
  /** Set when no featured preset existed for the selected domain. */
  noFeatured?: boolean;
  /** Set when install rejected; surfaced inline next to the domain. */
  error?: string;
  /** Browse-marketplace deep-link count for additional non-featured presets. */
  additionalCount: number;
}

export default function MarketplaceOnboardingPage(): ReactNode {
  const router = useRouter();
  const isMobile = useIsMobile();

  // Hydrate the user's chosen catalog URL from Dexie before kicking off the
  // network fetch, mirroring MarketplacePage. `null` means "not yet loaded"
  // — we treat that as the loading state so we don't briefly request
  // DEFAULT_CATALOG_URL and then re-request the override.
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
  const { catalog, isLoading, error } = useCatalog(
    catalogUrl ?? DEFAULT_CATALOG_URL
  );

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [phase, setPhase] = useState<"pick" | "installing" | "done">("pick");
  const [outcomes, setOutcomes] = useState<DomainOutcome[]>([]);

  // Derive per-domain summaries from the catalog. Featured pick is the first
  // `featured: true` preset within the domain — matches MarketplacePage's
  // "Recommended" rail order.
  const summaries = useMemo<DomainSummary[]>(() => {
    if (!catalog) return [];
    return catalog.domains.map<DomainSummary>((domain) => {
      const inDomain = catalog.presets.filter((p) => p.domain === domain);
      const featured = inDomain.find((p) => p.featured) ?? null;
      const additionalCount = featured ? inDomain.length - 1 : inDomain.length;
      return { domain, featured, additionalCount };
    });
  }, [catalog]);

  const toggle = useCallback((domain: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(domain)) next.delete(domain);
      else next.add(domain);
      return next;
    });
  }, []);

  const markOnboarded = useCallback(async (): Promise<void> => {
    await settingsService.setMarketplaceOnboardedAt(Date.now());
  }, []);

  const handleSkip = useCallback(async (): Promise<void> => {
    await markOnboarded();
    router.replace("/marketplace");
  }, [markOnboarded, router]);

  const handleContinue = useCallback(async (): Promise<void> => {
    if (selected.size === 0) {
      // No selection → semantically equivalent to Skip.
      await handleSkip();
      return;
    }
    setPhase("installing");

    const selectedSummaries = summaries.filter((s) => selected.has(s.domain));
    const results: DomainOutcome[] = [];

    // Sequential installs keep typed errors associated with their domain
    // and avoid hammering the catalog CDN with parallel fetches.
    for (const s of selectedSummaries) {
      if (!s.featured) {
        results.push({
          domain: s.domain,
          noFeatured: true,
          additionalCount: s.additionalCount,
        });
        continue;
      }
      try {
        const installed = await installPreset(s.featured);
        results.push({
          domain: s.domain,
          installedName: installed.manifest.name,
          additionalCount: s.additionalCount,
        });
      } catch (err) {
        results.push({
          domain: s.domain,
          error:
            err instanceof Error
              ? err.message
              : "Install failed for an unknown reason.",
          additionalCount: s.additionalCount,
        });
      }
    }

    setOutcomes(results);
    await markOnboarded();
    setPhase("done");
  }, [handleSkip, markOnboarded, selected, summaries]);

  const handleFinish = useCallback((): void => {
    router.replace("/marketplace");
  }, [router]);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader title="Marketplace" icon={<Store className="h-5 w-5" />} />

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        {isLoading && !catalog && (
          <div
            className="flex items-center gap-2 text-sm text-foreground-muted"
            aria-busy="true"
          >
            <Spinner className="h-4 w-4" />
            Loading catalog…
          </div>
        )}

        {error && !catalog && (
          <div
            role="alert"
            className="flex flex-col items-center justify-center rounded-lg border border-destructive/40 bg-destructive/5 px-6 py-12 text-center"
          >
            <h2 className="text-sm font-semibold text-foreground">
              Couldn&apos;t load the catalog
            </h2>
            <p className="mt-1 max-w-md text-xs text-foreground-muted">
              {error.message}
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => router.replace("/marketplace")}
            >
              Back to marketplace
            </Button>
          </div>
        )}

        {catalog && phase === "pick" && (
          <PickPhase
            summaries={summaries}
            selected={selected}
            onToggle={toggle}
            onSkip={() => {
              void handleSkip();
            }}
            onContinue={() => {
              void handleContinue();
            }}
            isMobile={isMobile}
          />
        )}

        {phase === "installing" && (
          <div
            className="flex items-center gap-2 text-sm text-foreground-muted"
            aria-busy="true"
            aria-live="polite"
          >
            <Spinner className="h-4 w-4" />
            Installing featured presets…
          </div>
        )}

        {phase === "done" && (
          <DonePhase outcomes={outcomes} onFinish={handleFinish} />
        )}
      </main>
    </div>
  );
}

interface PickPhaseProps {
  summaries: DomainSummary[];
  selected: Set<string>;
  onToggle: (domain: string) => void;
  onSkip: () => void;
  onContinue: () => void;
  isMobile: boolean;
}

function PickPhase({
  summaries,
  selected,
  onToggle,
  onSkip,
  onContinue,
  isMobile: _isMobile,
}: PickPhaseProps): ReactNode {
  // Note: mobile/desktop layout is driven by responsive Tailwind classes,
  // not the `isMobile` flag — keeps SSR-rendered first paint matching the
  // viewport breakpoint without flicker.
  void _isMobile;
  return (
    <section>
      <header className="mb-6">
        <div className="mb-2 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
          <h1 className="text-xl font-semibold text-foreground">
            Welcome to the Marketplace
          </h1>
        </div>
        <p className="text-sm text-foreground-muted">
          Pick the domains you translate in. We&apos;ll install the recommended
          glossary preset for each — you can always browse and add more later.
        </p>
      </header>

      {summaries.length === 0 ? (
        <p className="text-sm text-foreground-muted">
          No domains found in the catalog yet.
        </p>
      ) : (
        <fieldset className="mb-8">
          <legend className="sr-only">Select domains</legend>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {summaries.map((s) => {
              const isSelected = selected.has(s.domain);
              return (
                <button
                  key={s.domain}
                  type="button"
                  role="checkbox"
                  aria-checked={isSelected}
                  onClick={() => onToggle(s.domain)}
                  className={cn(
                    "flex min-h-11 items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm transition",
                    isSelected
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-card text-foreground-muted hover:border-border-muted hover:text-foreground"
                  )}
                >
                  {isSelected && (
                    <Check
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                  )}
                  <span className="capitalize">{s.domain}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          variant="secondary"
          onClick={onSkip}
          className="w-full sm:flex-1"
        >
          Skip
        </Button>
        <Button
          variant="primary"
          onClick={onContinue}
          className="w-full sm:flex-1"
        >
          Continue
        </Button>
      </div>
    </section>
  );
}

interface DonePhaseProps {
  outcomes: DomainOutcome[];
  onFinish: () => void;
}

function DonePhase({ outcomes, onFinish }: DonePhaseProps): ReactNode {
  const installedCount = outcomes.filter((o) => o.installedName).length;
  return (
    <section>
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-foreground">
          You&apos;re all set
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          {installedCount === 0
            ? "Nothing was installed — browse the marketplace any time."
            : `Installed ${installedCount} preset${installedCount === 1 ? "" : "s"}.`}
        </p>
      </header>

      <ul className="mb-8 space-y-3">
        {outcomes.map((o) => (
          <li
            key={o.domain}
            className="rounded-lg border border-border bg-card px-4 py-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground capitalize">
                  {o.domain}
                </p>
                {o.installedName && (
                  <p className="mt-0.5 text-xs text-success">
                    Installed {o.installedName}
                  </p>
                )}
                {o.noFeatured && (
                  <p className="mt-0.5 flex items-start gap-1 text-xs text-foreground-muted">
                    <AlertTriangle
                      className="mt-0.5 h-3 w-3 shrink-0 text-warning"
                      aria-hidden="true"
                    />
                    <span>
                      No featured preset for {o.domain} yet; browse marketplace
                      to install one
                    </span>
                  </p>
                )}
                {o.error && (
                  <p className="mt-0.5 text-xs text-destructive">{o.error}</p>
                )}
              </div>
            </div>
            {o.additionalCount > 0 && (
              <p className="mt-2 text-xs text-foreground-muted">
                {o.additionalCount} more {o.domain} preset
                {o.additionalCount === 1 ? "" : "s"} available —{" "}
                <Link
                  href={`/marketplace?domain=${encodeURIComponent(o.domain)}`}
                  className="text-primary hover:underline"
                >
                  Browse marketplace
                </Link>
              </p>
            )}
          </li>
        ))}
      </ul>

      <Button variant="primary" onClick={onFinish} className="w-full sm:w-auto">
        Go to marketplace
      </Button>
    </section>
  );
}
