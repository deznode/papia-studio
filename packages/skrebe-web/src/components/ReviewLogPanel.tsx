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
}: ReviewLogPanelProps) {
  const filterOptionsWithCounts = useMemo(
    () =>
      FILTER_OPTIONS.map((opt) => ({
        ...opt,
        count: opt.value === 'all' ? stats.total : stats.byType[opt.value] ?? 0,
      })),
    [stats]
  );

  return (
    <aside
      className={`flex flex-col border-l border-border bg-background shrink-0 transition-all duration-200 ${
        isExpanded ? 'w-80' : 'w-0 border-l-0'
      } overflow-hidden`}
    >
      {/* Header */}
      <div className="flex items-center justify-between h-11 px-4 border-b border-border shrink-0">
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

      {/* Filter Tabs */}
      <div className="px-3 py-2 border-b border-border shrink-0">
        <div className="flex h-8 w-full items-center justify-center rounded-lg bg-background-tertiary p-1">
          {filterOptionsWithCounts.map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer h-full grow items-center justify-center rounded-md px-1 text-[11px] font-semibold transition-all ${
                filter === option.value
                  ? 'bg-background shadow-sm text-primary'
                  : 'text-foreground-muted hover:text-foreground'
              }`}
            >
              <span className="truncate">{option.label}</span>
              <input
                type="radio"
                name="reviewlog-filter"
                value={option.value}
                checked={filter === option.value}
                onChange={() => onFilterChange(option.value)}
                className="hidden"
              />
            </label>
          ))}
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
        <span className="text-[10px] font-medium text-foreground-faint">
          <kbd className="px-1 py-0.5 bg-background-tertiary rounded text-[9px] border border-border">&#8984;&#8679;R</kbd>
          {' '}toggle
        </span>
      </div>
    </aside>
  );
}

interface ReviewLogPanelToggleProps {
  eventCount: number;
  isExpanded: boolean;
  onToggleExpanded: () => void;
}

/**
 * Floating toggle button shown when ReviewLogPanel is collapsed
 */
export function ReviewLogPanelToggle({
  eventCount,
  isExpanded,
  onToggleExpanded,
}: ReviewLogPanelToggleProps) {
  if (isExpanded) return null;

  return (
    <button
      onClick={onToggleExpanded}
      className="fixed right-4 top-1/2 translate-y-16 z-10 flex items-center gap-2 px-3 py-2 bg-background border border-border rounded-lg shadow-lg hover:bg-background-secondary transition-all"
      title="Open Review Log (Cmd+Shift+R)"
    >
      <svg className="w-4 h-4 text-foreground-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
      {eventCount > 0 && (
        <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-foreground-faint/15 text-[10px] font-bold text-foreground-muted">
          {eventCount}
        </span>
      )}
    </button>
  );
}
