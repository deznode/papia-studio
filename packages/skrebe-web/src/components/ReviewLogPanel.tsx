"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { ReviewEvent } from "@papia/text-core";
import type { FilterValue, ReviewLogStats } from "@papia/skrebe-editor";
import { ReviewEventRow } from "./ReviewEventRow";
import { PanelCloseButton, PanelHeader } from "@/components/ui/PanelHeader";
import { PanelFooter, PanelKbdHint } from "@/components/ui/PanelFooter";
import { PanelSplitButton } from "@/components/PanelSplitButton";

interface ReviewLogPanelProps {
  events: ReviewEvent[];
  filter: FilterValue;
  onFilterChange: (value: FilterValue) => void;
  stats: ReviewLogStats;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  /** When true, hides panel chrome (header, kbd hints) for use inside a BottomSheet */
  embedded?: boolean;
  /** Option C: show the split affordance in the header (left of close). */
  canSplit?: boolean;
  /** Option C: a secondary (panel or chooser) is currently open → active state. */
  isSplitOpen?: boolean;
  /** Option C: toggle the secondary slot (open chooser / close secondary). */
  onToggleSplit?: () => void;
}

/**
 * Values only. The labels used to sit beside them here, which made this
 * module-scope array a per-process cache of one locale (spec 070 FR-003);
 * they are resolved at render from `reviewLog.filters.*` / `issues.filters.all`.
 */
const FILTER_VALUES: FilterValue[] = [
  "all",
  "created",
  "generated",
  "edited",
  "accepted",
  "rejected",
  "approved",
];

/**
 * ReviewLogPanel - Collapsible right panel for review event history
 *
 * Mirrors VersionHistoryPanel structure: aside → header → filter bar → list → footer
 */
export function ReviewLogPanel({
  events,
  filter,
  onFilterChange,
  stats,
  isExpanded,
  onToggleExpanded,
  embedded = false,
  canSplit,
  isSplitOpen,
  onToggleSplit,
}: ReviewLogPanelProps) {
  const t = useTranslations("reviewLog");
  const tPanels = useTranslations("panels");
  const tIssues = useTranslations("issues");

  const filterOptionsWithCounts = useMemo(
    () =>
      FILTER_VALUES.map((value) => ({
        value,
        // "All" is shared with the Issues panel's identical filter strip; the
        // six event types are this panel's own.
        label: value === "all" ? tIssues("filters.all") : t(`filters.${value}`),
        count: value === "all" ? stats.total : (stats.byType[value] ?? 0),
      })),
    [stats, t, tIssues]
  );

  const Wrapper = embedded ? "div" : "aside";

  return (
    <Wrapper
      className={
        embedded
          ? "flex flex-1 flex-col overflow-hidden bg-background"
          : `flex shrink-0 flex-col overflow-hidden border-l border-border bg-background ${
              isExpanded ? "w-full flex-1" : "hidden"
            }`
      }
    >
      {/* Header — hidden when embedded (BottomSheet provides title) */}
      {!embedded && (
        <PanelHeader title={tPanels("reviewlog")} count={stats.total}>
          {canSplit && onToggleSplit && (
            <PanelSplitButton
              isActive={!!isSplitOpen}
              onClick={onToggleSplit}
            />
          )}
          <PanelCloseButton
            onClick={onToggleExpanded}
            label={tPanels("collapse", { panel: tPanels("reviewlog") })}
          />
        </PanelHeader>
      )}

      {/* Filter Chips */}
      <div className="shrink-0 border-b border-border p-3">
        <div className="no-scrollbar flex h-9 items-center overflow-x-auto rounded-lg bg-background-tertiary p-1">
          {filterOptionsWithCounts.map((option) => {
            const isSelected = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onFilterChange(option.value)}
                className={`flex h-full shrink-0 cursor-pointer items-center justify-center rounded-md px-2.5 text-[11.5px] font-semibold transition-all ${
                  isSelected
                    ? "bg-background text-primary shadow-sm"
                    : "text-foreground-muted hover:text-foreground"
                }`}
                aria-pressed={isSelected}
              >
                {option.label}
                {option.count > 0 && (
                  <span
                    className={`ml-1 ${isSelected ? "text-primary/70" : "text-foreground-faint"}`}
                  >
                    {option.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Event List or Empty State */}
      <div className="flex-1 overflow-y-auto">
        {events.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-background-tertiary">
              <svg
                className="h-5 w-5 text-foreground-muted"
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
            </div>
            <p className="text-sm font-medium text-foreground-muted">
              {/* One complete sentence per filter rather than "No {type}
                  events" with the type spliced in — the frame is
                  English-specific and the translated noun need not fit it. */}
              {filter === "all" ? t("emptyAll") : t(`emptyFiltered.${filter}`)}
            </p>
            {filter !== "all" && (
              <p className="mt-1 text-[11px] text-foreground-faint">
                {t("emptyHint")}
              </p>
            )}
          </div>
        ) : (
          events.map((event) => <ReviewEventRow key={event.id} event={event} />)
        )}
      </div>

      {/* Footer */}
      <PanelFooter label={t("eventCount", { count: events.length })}>
        {!embedded && (
          <PanelKbdHint keys="⌘⇧R" action={tPanels("toggleHint")} />
        )}
      </PanelFooter>
    </Wrapper>
  );
}
