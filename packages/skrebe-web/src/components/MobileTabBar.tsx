"use client";

import { useState, useCallback, useRef } from "react";
import Link from "next/link";
import { Store } from "lucide-react";
import type { BundleMode } from "@papia/text-core";
import type { RightPanel } from "@/types";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import { useAvailableUpdates } from "@/hooks/useAvailableUpdates";
import { useSavedCatalogUrl } from "@/hooks/useSavedCatalogUrl";
import {
  BADGE_SEVERITY_STYLES,
  BADGE_DEFAULT_STYLE,
  type BadgeSeverity,
} from "@/lib/badge-styles";
import { SparkleIcon } from "./icons/SparkleIcon";

interface MobileTabBarProps {
  activePanel: RightPanel;
  onTogglePanel: (panel: Exclude<RightPanel, "none">) => void;
  /**
   * Spec 050 refactor / W5 — drives the first primary tab.
   * `"monolingual"` swaps Issues → Proofread (sparkle ✦ + primary badge of
   * `proofreadProposalCount`); bilingual keeps Issues. The other three
   * primary tabs (Glossary, Dictionary, History) and the overflow tab are
   * mode-invariant.
   */
  mode: BundleMode;
  issueCount: number;
  issuesSeverity?: BadgeSeverity;
  /** Spec 050 refactor / W5 — Proofread badge count (monolingual only). */
  proofreadProposalCount: number;
  glossaryCount: number;
  wordListCount: number;
  versionCount: number;
  reviewLogCount: number;
}

interface TabItem {
  id: Exclude<RightPanel, "none">;
  label: string;
  icon: React.ReactNode;
}

const ISSUES_TAB: TabItem = {
  id: "issues",
  label: "Issues",
  icon: (
    <svg
      className="h-5 w-5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
      />
    </svg>
  ),
};

const PROOFREAD_TAB: TabItem = {
  id: "proofread",
  label: "Proofread",
  icon: <SparkleIcon className="h-5 w-5" />,
};

const COMMON_PRIMARY_TABS: TabItem[] = [
  {
    id: "glossary",
    label: "Glossary",
    icon: (
      <svg
        className="h-5 w-5"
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
    ),
  },
  {
    id: "wordlist",
    label: "Dictionary",
    icon: (
      <svg
        className="h-5 w-5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129"
        />
      </svg>
    ),
  },
  {
    id: "history",
    label: "History",
    icon: (
      <svg
        className="h-5 w-5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
    ),
  },
];

const OVERFLOW_TABS: TabItem[] = [
  {
    id: "reviewlog",
    label: "Review Log",
    icon: (
      <svg
        className="h-5 w-5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
        />
      </svg>
    ),
  },
];

function TabBadge({
  count,
  severity,
}: {
  count: number;
  severity?: BadgeSeverity;
}) {
  if (count === 0) return null;
  return (
    <span
      className={`absolute -top-1 -right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold ${
        severity ? BADGE_SEVERITY_STYLES[severity] : BADGE_DEFAULT_STYLE
      }`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function MobileTabBar({
  activePanel,
  onTogglePanel,
  mode,
  issueCount,
  issuesSeverity,
  proofreadProposalCount,
  glossaryCount,
  wordListCount,
  versionCount,
  reviewLogCount,
}: MobileTabBarProps) {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const closeMore = useCallback(() => setIsMoreOpen(false), []);
  useOnClickOutside(moreRef, closeMore, isMoreOpen);

  // FR-006: surface the update-count badge on the Marketplace entry inside
  // the More popover. The tab bar already shows 4 primary panel tabs +
  // "More", so Marketplace (a route, not a panel) lives in overflow. Pass
  // the saved catalog URL so the badge tracks the user's chosen catalog.
  const savedCatalogUrl = useSavedCatalogUrl();
  const { count: marketplaceUpdateCount } =
    useAvailableUpdates(savedCatalogUrl);

  // Spec 050 refactor / W5 — first primary tab is mode-derived: Proofread
  // (sparkle ✦) in monolingual, Issues in bilingual. The other three
  // primary tabs and the overflow tab are mode-invariant.
  const isMonolingual = mode === "monolingual";
  const firstTab = isMonolingual ? PROOFREAD_TAB : ISSUES_TAB;
  const PRIMARY_TABS: TabItem[] = [firstTab, ...COMMON_PRIMARY_TABS];

  function getBadgeCount(panelId: TabItem["id"]): number {
    switch (panelId) {
      case "issues":
        return issueCount;
      case "proofread":
        return proofreadProposalCount;
      case "glossary":
        return glossaryCount;
      case "wordlist":
        return wordListCount;
      case "history":
        return versionCount;
      case "reviewlog":
        return reviewLogCount;
      default:
        return 0;
    }
  }

  function getBadgeSeverity(panelId: TabItem["id"]): BadgeSeverity | undefined {
    if (panelId === "issues" && issueCount > 0) return issuesSeverity;
    if (panelId === "proofread" && proofreadProposalCount > 0) return "info";
    return undefined;
  }

  const isOverflowActive = OVERFLOW_TABS.some((t) => activePanel === t.id);

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-1px_3px_rgba(0,0,0,0.05)]"
      role="tablist"
      aria-label="Tool panels"
    >
      <div className="flex h-14 items-center justify-around">
        {PRIMARY_TABS.map((tab) => {
          const isActive = activePanel === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              aria-label={tab.label}
              onClick={() => onTogglePanel(tab.id)}
              className={`flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                isActive ? "text-primary" : "text-foreground-muted"
              }`}
            >
              <span className="relative">
                {tab.icon}
                <TabBadge
                  count={getBadgeCount(tab.id)}
                  severity={getBadgeSeverity(tab.id)}
                />
              </span>
              <span className="text-[10px] leading-tight font-medium">
                {tab.label}
              </span>
            </button>
          );
        })}

        {/* More tab with popover */}
        <div className="relative" ref={moreRef}>
          <button
            role="tab"
            aria-selected={isOverflowActive || isMoreOpen}
            aria-label="More panels"
            aria-haspopup="true"
            aria-expanded={isMoreOpen}
            onClick={() => setIsMoreOpen(!isMoreOpen)}
            className={`flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
              isOverflowActive || isMoreOpen
                ? "text-primary"
                : "text-foreground-muted"
            }`}
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 12h.01M12 12h.01M19 12h.01"
              />
            </svg>
            <span className="text-[10px] leading-tight font-medium">More</span>
          </button>

          {isMoreOpen && (
            <div className="absolute right-0 bottom-full z-50 mb-2 w-48 rounded-lg border border-border bg-background py-1 shadow-xl">
              {OVERFLOW_TABS.map((tab) => {
                const count = getBadgeCount(tab.id);
                const isActive = activePanel === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      onTogglePanel(tab.id);
                      setIsMoreOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-primary/5 text-primary"
                        : "text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
                    }`}
                  >
                    {tab.icon}
                    <span className="flex-1 text-left">{tab.label}</span>
                    {count > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${BADGE_DEFAULT_STYLE}`}
                      >
                        {count > 99 ? "99+" : count}
                      </span>
                    )}
                  </button>
                );
              })}
              <Link
                href="/marketplace"
                onClick={() => setIsMoreOpen(false)}
                aria-label="Marketplace"
                className="flex w-full items-center gap-2.5 px-3 py-2.5 text-xs font-medium text-foreground-muted transition-colors hover:bg-background-tertiary hover:text-foreground"
              >
                <Store className="h-5 w-5" />
                <span className="flex-1 text-left">Marketplace</span>
                {marketplaceUpdateCount > 0 && (
                  <span
                    aria-label={`${marketplaceUpdateCount} preset updates available`}
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${BADGE_DEFAULT_STYLE}`}
                  >
                    {marketplaceUpdateCount > 99
                      ? "99+"
                      : marketplaceUpdateCount}
                  </span>
                )}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
