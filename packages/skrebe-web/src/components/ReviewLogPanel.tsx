"use client";

import { useMemo } from "react";
import type { ReviewEvent } from "@papia/text-core";
import type { FilterValue, ReviewLogStats } from "@papia/skrebe-editor";
import { ReviewEventRow } from "./ReviewEventRow";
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

const FILTER_OPTIONS: { value: FilterValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: "created", label: "Created" },
  { value: "generated", label: "Generated" },
  { value: "edited", label: "Edited" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
  { value: "approved", label: "Approved" },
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
  const filterOptionsWithCounts = useMemo(
    () =>
      FILTER_OPTIONS.map((opt) => ({
        ...opt,
        count:
          opt.value === "all" ? stats.total : (stats.byType[opt.value] ?? 0),
      })),
    [stats]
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
        <div className="flex h-9 shrink-0 items-center justify-between border-b border-border px-4">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-wider text-foreground-faint uppercase">
              Review Log
            </span>
            {stats.total > 0 && (
              <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-foreground-faint/15 px-1 text-[10px] font-bold text-foreground-muted">
                {stats.total}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {canSplit && onToggleSplit && (
              <PanelSplitButton
                isActive={!!isSplitOpen}
                onClick={onToggleSplit}
              />
            )}
            <button
              onClick={onToggleExpanded}
              className="rounded p-1 text-foreground-muted transition-colors hover:bg-background-secondary hover:text-foreground"
              title="Collapse panel"
              aria-label="Collapse panel"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Filter Chips */}
      <div className="shrink-0 border-b border-border px-3 py-2">
        <div className="no-scrollbar flex h-8 items-center overflow-x-auto rounded-lg bg-background-tertiary p-1">
          {filterOptionsWithCounts.map((option) => {
            const isSelected = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onFilterChange(option.value)}
                className={`flex h-full shrink-0 cursor-pointer items-center justify-center rounded-md px-2.5 text-[11px] font-semibold transition-all ${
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
              {filter === "all" ? "No events yet" : `No ${filter} events`}
            </p>
            {filter !== "all" && (
              <p className="mt-1 text-[11px] text-foreground-faint">
                Try selecting a different filter
              </p>
            )}
          </div>
        ) : (
          events.map((event) => <ReviewEventRow key={event.id} event={event} />)
        )}
      </div>

      {/* Footer */}
      <div className="flex h-10 shrink-0 items-center justify-between border-t border-border bg-background-secondary/50 px-4">
        <span className="text-[10px] font-medium text-foreground-faint">
          {events.length} event{events.length !== 1 ? "s" : ""}
        </span>
        {!embedded && (
          <span className="text-[10px] font-medium text-foreground-faint">
            <kbd className="rounded border border-border bg-background-tertiary px-1 py-0.5 text-[9px]">
              &#8984;&#8679;R
            </kbd>{" "}
            toggle
          </span>
        )}
      </div>
    </Wrapper>
  );
}
