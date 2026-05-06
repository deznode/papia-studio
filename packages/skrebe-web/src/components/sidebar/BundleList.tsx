"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { BundleListItem } from "@/types";

interface BundleListProps {
  bundles: BundleListItem[];
  activeBundleId: string | null;
  onSelectBundle: (id: string) => void;
  onGoHome: () => void;
}

export function BundleList({
  bundles,
  activeBundleId,
  onSelectBundle,
  onGoHome,
}: BundleListProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredBundles = useMemo(() => {
    if (!searchQuery.trim()) return bundles;
    const query = searchQuery.toLowerCase();
    return bundles.filter((b) =>
      (b.title || "Untitled").toLowerCase().includes(query)
    );
  }, [bundles, searchQuery]);

  return (
    <>
      {/* Search Bar */}
      <div className="p-3">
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
            placeholder="Find translation..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-md border border-border bg-background-tertiary py-1.5 pr-3 pl-9 text-xs text-foreground placeholder-foreground-faint transition-all outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/20"
          />
        </div>
      </div>

      {/* Nav Groups */}
      <div className="no-scrollbar flex-1 overflow-y-auto py-2">
        <div className="mb-6 px-3">
          <h3 className="mb-2 px-2 text-[10px] font-bold tracking-[0.15em] text-foreground-faint uppercase">
            Editor
          </h3>
          <nav className="space-y-0.5">
            <button
              onClick={onGoHome}
              className={`group flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-medium transition-all ${
                activeBundleId === null
                  ? "bg-primary/10 text-primary"
                  : "text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
              }`}
            >
              <svg
                className={`h-4 w-4 transition-colors group-hover:text-primary ${activeBundleId === null ? "text-primary" : "text-foreground-faint"}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                />
              </svg>
              Dashboard
            </button>
            <button className="group flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-medium text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground">
              <svg
                className="h-4 w-4 text-foreground-faint transition-colors group-hover:text-primary"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              Recent Tasks
            </button>
            {/* Papia ASR link */}
            <Link
              href="/papia"
              className="group flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-medium text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
            >
              <svg
                className="h-4 w-4 text-foreground-faint transition-colors group-hover:text-primary"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 11a7 7 0 01-14 0m14 0a7 7 0 00-14 0m14 0v1a7 7 0 01-14 0v-1m14 0H5m7 7v3m-3 0h6"
                />
              </svg>
              Papia ASR
            </Link>
            {/* Dictionary Browser link */}
            <Link
              href="/dictionary"
              className="group flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-medium text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
            >
              <svg
                className="h-4 w-4 text-foreground-faint transition-colors group-hover:text-primary"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                />
              </svg>
              Dictionary
            </Link>
          </nav>
        </div>

        <div className="px-3">
          <div className="mb-2 flex items-center justify-between px-2">
            <h3 className="text-[10px] font-bold tracking-[0.15em] text-foreground-faint uppercase">
              Drafts
            </h3>
            <span className="rounded bg-background-tertiary px-1 text-[9px] font-bold text-foreground-faint">
              {filteredBundles.length}
            </span>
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
                  <span className="truncate">{bundle.title || "Untitled"}</span>
                </div>
                {activeBundleId === bundle.id && (
                  <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary"></div>
                )}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </>
  );
}
