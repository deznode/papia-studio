"use client";

import type { ReactNode } from "react";
import type { CheckSummary } from "@papia/text-core";
import {
  Sparkles,
  TriangleAlert,
  Clock,
  ListChecks,
  Bookmark,
  BookOpen,
} from "lucide-react";
import type { RightPanel } from "@/types";
import {
  BADGE_SEVERITY_STYLES,
  BADGE_DEFAULT_STYLE,
  type BadgeSeverity,
} from "@/lib/badge-styles";

interface PanelIconStripProps {
  activePanel: RightPanel;
  onTogglePanel: (panel: Exclude<RightPanel, "none">) => void;
  issuesSummary: CheckSummary | null;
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

const PROOFREAD_ITEM: PanelItem = {
  id: "proofread",
  label: "Proofread",
  shortcut: "⌘⇧P",
  icon: <Sparkles className="h-5 w-5" aria-hidden="true" />,
  ariaLabel: "Toggle Proofread panel",
};

const ISSUES_ITEM: PanelItem = {
  id: "issues",
  label: "Issues",
  shortcut: "⌘⇧M",
  icon: <TriangleAlert className="h-5 w-5" aria-hidden="true" />,
};

const COMMON_ITEMS: PanelItem[] = [
  {
    id: "history",
    label: "History",
    shortcut: "⌘⇧H",
    icon: <Clock className="h-5 w-5" aria-hidden="true" />,
  },
  {
    id: "reviewlog",
    label: "Review Log",
    shortcut: "⌘⇧R",
    icon: <ListChecks className="h-5 w-5" aria-hidden="true" />,
  },
  {
    id: "glossary",
    label: "Glossary",
    shortcut: "⌘⇧G",
    icon: <Bookmark className="h-5 w-5" aria-hidden="true" />,
  },
  {
    id: "wordlist",
    label: "Dictionary",
    shortcut: "⌘K",
    icon: <BookOpen className="h-5 w-5" aria-hidden="true" />,
  },
];

export function PanelIconStrip({
  activePanel,
  onTogglePanel,
  issuesSummary,
  proofreadProposalCount,
  versionCount,
  reviewLogCount,
  glossaryCount,
  wordListCount,
}: PanelIconStripProps) {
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
        {renderItem(PROOFREAD_ITEM)}
        {/* Spec 050 refactor / W5 (revised 2026-06-03) — permanent hairline
            between "this-document review" (Proofread) and shared/global
            knowledge sources (Issues + History + Review log + Glossary +
            Dictionary). Reads as a section rule, not a mode marker — strip
            is mode-invariant per the design-intent override. */}
        <div
          aria-hidden="true"
          className="mt-1 mb-2 h-px w-6 bg-border"
          data-testid="panel-strip-separator"
        />
        {renderItem(ISSUES_ITEM)}
        {COMMON_ITEMS.map(renderItem)}
      </div>
    </div>
  );
}
