"use client";

import { useState, useCallback, useRef } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  Sparkles,
  TriangleAlert,
  Bookmark,
  BookOpen,
  Clock,
  ListChecks,
  Database,
  MoreHorizontal,
  Store,
} from "lucide-react";
import type { CheckSummary } from "@papia/text-core";
import type { RightPanel } from "@/types";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import { useAvailableUpdates } from "@/hooks/useAvailableUpdates";
import { useSavedCatalogUrl } from "@/hooks/useSavedCatalogUrl";
import type { BadgeSeverity } from "@/lib/editor/panel-companions";
import {
  getBadgeSeverity,
  panelBadgeStyle,
} from "@/lib/editor/panel-companions";

// Marketplace is a route, not a panel, so its badge sits outside the shared
// PANEL_BADGE_STYLES scale — the accent pill marks "there's something new
// off-app" rather than a count of things in this document.
const MARKETPLACE_PILL =
  "bg-[oklch(from_var(--accent)_l_c_h_/_0.9)] text-accent-foreground";

interface MobileTabBarProps {
  activePanel: RightPanel;
  onTogglePanel: (panel: Exclude<RightPanel, "none">) => void;
  /**
   * Full summary rather than a bare count, mirroring `PanelIconStrip`. The
   * badge colour is severity-driven, so handing this surface only a total is
   * what let the tab bar and the docked panel disagree about one document.
   */
  issuesSummary: CheckSummary | null;
  proofreadProposalCount: number;
  glossaryCount: number;
  wordListCount: number;
  versionCount: number;
  reviewLogCount: number;
  translationMemoryCount: number;
}

/**
 * Icon only — **no label**. Spec 070 T-08: these seven labels were the third
 * independent copy of the same strings (the others were `PANEL_LABELS` in
 * `panel-companions.ts` and `PanelItem` in `PanelIconStrip.tsx`). All three now
 * resolve `panels.<id>` from the catalog, so the mobile bar and the desktop
 * strip cannot disagree about what a panel is called.
 */
interface TabItem {
  id: Exclude<RightPanel, "none">;
  icon: React.ReactNode;
}

const PROOFREAD_TAB: TabItem = {
  id: "proofread",
  icon: <Sparkles className="h-5 w-5" aria-hidden="true" />,
};

const ISSUES_TAB: TabItem = {
  id: "issues",
  icon: <TriangleAlert className="h-5 w-5" aria-hidden="true" />,
};

const GLOSSARY_TAB: TabItem = {
  id: "glossary",
  icon: <Bookmark className="h-5 w-5" aria-hidden="true" />,
};

const DICTIONARY_TAB: TabItem = {
  id: "wordlist",
  icon: <BookOpen className="h-5 w-5" aria-hidden="true" />,
};

const HISTORY_TAB: TabItem = {
  id: "history",
  icon: <Clock className="h-5 w-5" aria-hidden="true" />,
};

const REVIEWLOG_TAB: TabItem = {
  id: "reviewlog",
  icon: <ListChecks className="h-5 w-5" aria-hidden="true" />,
};

const TM_TAB: TabItem = {
  id: "tm",
  icon: <Database className="h-5 w-5" aria-hidden="true" />,
};

// Spec 050 refactor (revised 2026-06-03 PM) — mobile bar is **mode-invariant**
// and mirrors the desktop activity strip's design intent (both Proofread and
// Issues stay visible in both modes; see PanelIconStrip.tsx). 5-slot layout at
// 375px: 4 primary tabs + More for the time-based overflow group. History
// moves to overflow alongside Review Log so the bar fits comfortably with
// ≥44px tap targets.
const PRIMARY_TABS: TabItem[] = [
  PROOFREAD_TAB,
  ISSUES_TAB,
  GLOSSARY_TAB,
  DICTIONARY_TAB,
];

const OVERFLOW_TABS: TabItem[] = [TM_TAB, HISTORY_TAB, REVIEWLOG_TAB];

function TabBadge({
  count,
  panelId,
  issuesSeverity,
}: {
  count: number;
  panelId: TabItem["id"];
  /** Only consumed for the `issues` tab; every other pill is a neutral tally. */
  issuesSeverity: BadgeSeverity;
}) {
  if (count === 0) return null;
  return (
    <span
      className={`absolute -top-1.5 -right-1.5 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-1 text-[9px] leading-none font-bold ${panelBadgeStyle(panelId, issuesSeverity)}`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function MobileTabBar({
  activePanel,
  onTogglePanel,
  issuesSummary,
  proofreadProposalCount,
  glossaryCount,
  wordListCount,
  versionCount,
  reviewLogCount,
  translationMemoryCount,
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

  const t = useTranslations("panels");
  const tNav = useTranslations("appNav");
  const tCommon = useTranslations("common");
  const issuesSeverity = getBadgeSeverity(issuesSummary);

  function getBadgeCount(panelId: TabItem["id"]): number {
    switch (panelId) {
      case "issues":
        return issuesSummary?.total ?? 0;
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
      case "tm":
        return translationMemoryCount;
      default:
        return 0;
    }
  }

  const isOverflowActive = OVERFLOW_TABS.some((tab) => activePanel === tab.id);

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-1px_3px_rgba(0,0,0,0.05)]"
      role="tablist"
      aria-label={t("toolPanels")}
    >
      <div className="flex h-14 items-center justify-around">
        {PRIMARY_TABS.map((tab) => {
          const isActive = activePanel === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              aria-label={t(tab.id)}
              onClick={() => onTogglePanel(tab.id)}
              className={`flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                isActive ? "text-primary" : "text-foreground-muted"
              }`}
            >
              <span className="relative">
                {tab.icon}
                <TabBadge
                  count={getBadgeCount(tab.id)}
                  panelId={tab.id}
                  issuesSeverity={issuesSeverity}
                />
              </span>
              <span className="text-[10px] leading-tight font-medium">
                {t(tab.id)}
              </span>
            </button>
          );
        })}

        {/* More tab with popover */}
        <div className="relative" ref={moreRef}>
          <button
            role="tab"
            aria-selected={isOverflowActive || isMoreOpen}
            aria-label={t("morePanels")}
            aria-haspopup="true"
            aria-expanded={isMoreOpen}
            onClick={() => setIsMoreOpen(!isMoreOpen)}
            className={`flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
              isOverflowActive || isMoreOpen
                ? "text-primary"
                : "text-foreground-muted"
            }`}
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
            <span className="text-[10px] leading-tight font-medium">
              {t("more")}
            </span>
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
                    <span className="flex-1 text-left">{t(tab.id)}</span>
                    {count > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${panelBadgeStyle(tab.id, issuesSeverity)}`}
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
                aria-label={tNav("marketplace")}
                className="flex w-full items-center gap-2.5 px-3 py-2.5 text-xs font-medium text-foreground-muted transition-colors hover:bg-background-tertiary hover:text-foreground"
              >
                <Store className="h-5 w-5" />
                <span className="flex-1 text-left">{tNav("marketplace")}</span>
                {marketplaceUpdateCount > 0 && (
                  <span
                    aria-label={tCommon("presetUpdates", {
                      count: marketplaceUpdateCount,
                    })}
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${MARKETPLACE_PILL}`}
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
