'use client';

import { useMemo } from 'react';
import type { ReviewEvent } from '@papia/text-core';
import type { FilterValue, ReviewLogStats } from '@/hooks/useReviewLog';
import { ReviewEventRow } from './ReviewEventRow';

interface ReviewLogPanelProps {
  events: ReviewEvent[];
  filter: FilterValue;
  onFilterChange: (value: FilterValue) => void;
  stats: ReviewLogStats;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  /** When true, hides panel chrome (header, kbd hints) for use inside a BottomSheet */
  embedded?: boolean;
}

const FILTER_OPTIONS: { value: FilterValue; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'created', label: 'Created' },
  { value: 'generated', label: 'Generated' },
  { value: 'edited', label: 'Edited' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'approved', label: 'Approved' },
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
}: ReviewLogPanelProps) {
  const filterOptionsWithCounts = useMemo(
    () =>
      FILTER_OPTIONS.map((opt) => ({
        ...opt,
        count: opt.value === 'all' ? stats.total : stats.byType[opt.value] ?? 0,
      })),
    [stats]
  );

  const Wrapper = embedded ? 'div' : 'aside';

  return (
    <Wrapper
      className={embedded
        ? 'flex flex-col flex-1 bg-background overflow-hidden'
        : `flex flex-col border-l border-border bg-background shrink-0 transition-all duration-200 ${
            isExpanded ? 'w-80' : 'w-0 border-l-0'
          } overflow-hidden`
      }
    >
      {/* Header — hidden when embedded (BottomSheet provides title) */}
      {!embedded && (
      <div className="flex items-center justify-between h-9 px-4 border-b border-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-foreground-faint">
            Review Log
          </span>
          {stats.total > 0 && (
            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-foreground-faint/15 text-[10px] font-bold text-foreground-muted">
              {stats.total}
            </span>
          )}
        </div>
        <button
          onClick={onToggleExpanded}
          className="p-1 text-foreground-muted hover:text-foreground hover:bg-background-secondary rounded transition-colors"
          title="Collapse panel"
          aria-label="Collapse panel"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      )}

      {/* Filter Chips */}
      <div className="px-3 py-2 border-b border-border shrink-0">
        <div className="flex h-8 items-center rounded-lg bg-background-tertiary p-1 overflow-x-auto no-scrollbar">
          {filterOptionsWithCounts.map((option) => {
            const isSelected = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onFilterChange(option.value)}
                className={`shrink-0 flex h-full items-center justify-center rounded-md px-2.5 text-[11px] font-semibold transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-background shadow-sm text-primary'
                    : 'text-foreground-muted hover:text-foreground'
                }`}
                aria-pressed={isSelected}
              >
                {option.label}
                {option.count > 0 && (
                  <span className={`ml-1 ${isSelected ? 'text-primary/70' : 'text-foreground-faint'}`}>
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
          <div className="flex-1 flex flex-col items-center justify-center py-12 px-6 text-center">
            <div className="w-10 h-10 rounded-full bg-background-tertiary flex items-center justify-center mb-3">
              <svg className="w-5 h-5 text-foreground-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="text-sm font-medium text-foreground-muted">
              {filter === 'all' ? 'No events yet' : `No ${filter} events`}
            </p>
            {filter !== 'all' && (
              <p className="text-[11px] text-foreground-faint mt-1">
                Try selecting a different filter
              </p>
            )}
          </div>
        ) : (
          events.map((event) => (
            <ReviewEventRow key={event.id} event={event} />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="h-10 px-4 border-t border-border flex items-center justify-between bg-background-secondary/50 shrink-0">
        <span className="text-[10px] font-medium text-foreground-faint">
          {events.length} event{events.length !== 1 ? 's' : ''}
        </span>
        {!embedded && (
        <span className="text-[10px] font-medium text-foreground-faint">
          <kbd className="px-1 py-0.5 bg-background-tertiary rounded text-[9px] border border-border">&#8984;&#8679;R</kbd>
          {' '}toggle
        </span>
        )}
      </div>
    </Wrapper>
  );
}