"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { BundleListItem } from "@/types";

interface BundleListProps {
  bundles: BundleListItem[];
  activeBundleId: string | null;
  onSelectBundle: (id: string) => void;
}

export function BundleList({
  bundles,
  activeBundleId,
  onSelectBundle,
}: BundleListProps) {
  const t = useTranslations("sidebar");
  const tCommon = useTranslations("common");
  const [searchQuery, setSearchQuery] = useState("");

  const untitled = tCommon("untitled");

  const filteredBundles = useMemo(() => {
    if (!searchQuery.trim()) return bundles;
    const query = searchQuery.toLowerCase();
    return bundles.filter((b) =>
      (b.title || untitled).toLowerCase().includes(query)
    );
  }, [bundles, searchQuery, untitled]);

  return (
    <div className="no-scrollbar flex-1 overflow-y-auto py-3">
      <div className="px-3">
        <div className="mb-2 flex items-center justify-between px-2">
          <h3 className="text-[10px] font-bold tracking-[0.15em] text-foreground-faint uppercase">
            {t("drafts")}
          </h3>
          <span className="rounded bg-background-tertiary px-1 text-[9px] font-bold text-foreground-faint">
            {filteredBundles.length}
          </span>
        </div>

        {/* Search — scoped to the Drafts list it filters. */}
        <div className="mb-2">
          <div className="group relative">
            <svg
              className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-foreground-faint transition-colors group-focus-within:text-primary"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              placeholder={t("findTranslation")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-md border border-border bg-background-tertiary py-1.5 pr-3 pl-9 text-xs text-foreground placeholder-foreground-faint transition-all outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/20"
            />
          </div>
        </div>

        <nav className="space-y-0.5">
          {filteredBundles.map((bundle) => (
            <button
              key={bundle.id}
              onClick={() => onSelectBundle(bundle.id)}
              className={`group flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                activeBundleId === bundle.id
                  ? "bg-primary/10 text-primary"
                  : "text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
              }`}
            >
              <div className="flex items-center gap-2.5 overflow-hidden">
                <svg
                  className={`h-4 w-4 flex-shrink-0 ${activeBundleId === bundle.id ? "text-primary" : "text-foreground-faint"}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <span className="truncate">{bundle.title || untitled}</span>
              </div>
              {activeBundleId === bundle.id && (
                <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary"></div>
              )}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
