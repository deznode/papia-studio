"use client";

import type { ReactNode } from "react";
import type { BundleMode, CheckSummary } from "@papia/text-core";
import type { RightPanel } from "@/types";
import {
  BADGE_SEVERITY_STYLES,
  BADGE_DEFAULT_STYLE,
  type BadgeSeverity,
} from "@/lib/badge-styles";
import { SparkleIcon } from "./icons/SparkleIcon";

interface PanelIconStripProps {
  activePanel: RightPanel;
  onTogglePanel: (panel: Exclude<RightPanel, "none">) => void;
  /**
   * Spec 050 refactor / W5 — drives the first activity-bar slot.
   * `"monolingual"` swaps the top item from Issues → Proofread; bilingual
   * keeps Issues. The four common items (history, reviewlog, glossary,
   * wordlist) are mode-invariant.
   */
  mode: BundleMode;
  issuesSummary: CheckSummary | null;
  /** Spec 050 refactor / W5 — Proofread badge count (monolingual only). */
  proofreadProposalCount: number;
  versionCount: number;
  reviewLogCount: number;
  glossaryCount: number;
  wordListCount: number;
}

interface BadgeInfo {
  count: number;
  severity?: BadgeSeverity;
}

interface PanelItem {
  id: Exclude<RightPanel, "none">;
  label: string;
  shortcut: string;
  icon: ReactNode;
  ariaLabel?: string;
}

const ISSUES_ITEM: PanelItem = {
  id: "issues",
  label: "Issues",
  shortcut: "⌘⇧M",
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

const PROOFREAD_ITEM: PanelItem = {
  id: "proofread",
  label: "Proofread",
  shortcut: "⌘⇧P",
  icon: <SparkleIcon className="h-5 w-5" />,
  ariaLabel: "Toggle Proofread panel",
};

const COMMON_ITEMS: PanelItem[] = [
  {
    id: "history",
    label: "History",
    shortcut: "⌘⇧H",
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
  {
    id: "reviewlog",
    label: "Review Log",
    shortcut: "⌘⇧R",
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
  {
    id: "glossary",
    label: "Glossary",
    shortcut: "⌘⇧G",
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
    shortcut: "⌘K",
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
];

export function PanelIconStrip({
  activePanel,
  onTogglePanel,
  mode,
  issuesSummary,
  proofreadProposalCount,
  versionCount,
  reviewLogCount,
  glossaryCount,
  wordListCount,
}: PanelIconStripProps) {
  const isMonolingual = mode === "monolingual";
  const firstItem = isMonolingual ? PROOFREAD_ITEM : ISSUES_ITEM;

  function getBadge(panelId: PanelItem["id"]): BadgeInfo | null {
    switch (panelId) {
      case "issues": {
        const count = issuesSummary?.total ?? 0;
        if (count === 0) return null;
        let severity: BadgeSeverity = "info";
        if (issuesSummary!.errors > 0) severity = "error";
        else if (issuesSummary!.warnings > 0) severity = "warning";
        return { count, severity };
      }
      case "proofread":
        return proofreadProposalCount > 0
          ? { count: proofreadProposalCount, severity: "info" }
          : null;
      case "history":
        return versionCount > 0 ? { count: versionCount } : null;
      case "reviewlog":
        return reviewLogCount > 0 ? { count: reviewLogCount } : null;
      case "glossary":
        return glossaryCount > 0 ? { count: glossaryCount } : null;
      case "wordlist":
        return wordListCount > 0 ? { count: wordListCount } : null;
    }
  }

  function renderItem(item: PanelItem) {
    const isActive = activePanel === item.id;
    const badge = getBadge(item.id);
    return (
      <button
        key={item.id}
        onClick={() => onTogglePanel(item.id)}
        aria-label={item.ariaLabel ?? `Toggle ${item.label}`}
        aria-pressed={isActive}
        className={`group/icon relative flex h-10 w-10 cursor-pointer items-center justify-center border-l-2 transition-colors ${
          isActive
            ? "border-primary text-primary"
            : "border-transparent text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
        }`}
      >
        {item.icon}
        {badge && (
          <span
            className={`absolute -top-0.5 -right-0.5 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-0.5 text-[8px] font-bold ${
              badge.severity
                ? BADGE_SEVERITY_STYLES[badge.severity]
                : BADGE_DEFAULT_STYLE
            }`}
          >
            {badge.count > 99 ? "99+" : badge.count}
          </span>
        )}
        {/* Tooltip — appears to the left */}
        <span className="pointer-events-none absolute right-full mr-2 rounded-md border border-border bg-popover px-2 py-1 text-xs font-medium whitespace-nowrap text-popover-foreground opacity-0 shadow-md transition-opacity group-hover/icon:opacity-100">
          {item.label}
          <span className="ml-1.5 text-[10px] text-foreground-muted">
            {item.shortcut}
          </span>
        </span>
      </button>
    );
  }

  return (
    <div className="flex w-12 shrink-0 flex-col items-center border-l border-border bg-background-secondary">
      <div className="h-9 w-full shrink-0 border-b border-border" />
      <div className="flex w-full flex-col items-center gap-1 py-2">
        {renderItem(firstItem)}
        {/* Spec 050 refactor / W5 — hairline separator between the
            mode-specific first item (Issues or Proofread) and the four
            mode-invariant common items. */}
        <div
          aria-hidden="true"
          className="mt-1 mb-2 h-px w-6 bg-border"
          data-testid="panel-strip-separator"
        />
        {COMMON_ITEMS.map(renderItem)}
      </div>
    </div>
  );
}
