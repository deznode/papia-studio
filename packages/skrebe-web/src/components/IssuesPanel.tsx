'use client';

import { useState, useMemo } from 'react';
import type { Annotation, CheckSummary, SuggestionCandidate } from '@papia/text-core';
import { IssuesBadge } from './IssuesBadge';
import { IssueRow } from './IssueRow';

type SeverityFilter = 'all' | 'error' | 'warning' | 'info';
type BadgeSeverity = 'success' | 'error' | 'warning' | 'info';

/** Determine badge severity based on check summary */
function getBadgeSeverity(summary: CheckSummary | null): BadgeSeverity {
  if (!summary || summary.total === 0) return 'success';
  if (summary.errors > 0) return 'error';
  if (summary.warnings > 0) return 'warning';
  return 'info';
}

interface IssuesPanelProps {
  /** All annotations from quality checks */
  annotations: Annotation[];
  /** Summary of quality check results */
  summary: CheckSummary | null;
  /** Whether the panel is expanded */
  isExpanded: boolean;
  /** Toggle panel expansion */
  onToggleExpanded: () => void;
  /** Navigate to an issue in the editor */
  onNavigateToIssue: (annotation: Annotation) => void;
  /** Currently active/selected annotation ID */
  activeAnnotationId?: string;
  /** Target text for line number calculation */
  targetText: string;
  /** Get suggestion candidates for an annotation */
  getCandidates?: (annotationId: string) => SuggestionCandidate[];
  /** Check if AI suggestions are loading for an annotation */
  isLoadingAI?: (annotationId: string) => boolean;
  /** Check if AI suggestions have been fetched for an annotation */
  hasFetchedAI?: (annotationId: string) => boolean;
  /** Request AI suggestions for an annotation */
  onRequestAISuggestions?: (annotationId: string) => void;
  /** Apply a candidate replacement for an annotation */
  onApplyCandidate?: (annotation: Annotation, candidate: SuggestionCandidate) => void;
  /** Dismiss/reject an annotation */
  onDismissAnnotation?: (annotation: Annotation) => void;
}

/**
 * Calculate line number from character position in text.
 * Returns 0 for document-level annotations (start === 0, end === 0).
 */
function getLineNumber(text: string, start: number, end: number): number {
  // Document-level sentinel: zero-length at position 0
  if (start === 0 && end === 0) return 0;
  const lines = text.slice(0, start).split('\n');
  return lines.length;
}

/**
 * IssuesPanel - Collapsible sidebar panel for browsing quality issues
 *
 * Features:
 * - Header with issue count badge and collapse toggle
 * - Filter tabs: All | Errors | Warnings | Info
 * - Scrollable list of IssueRow components
 * - Empty state when no issues found
 */
export function IssuesPanel({
  annotations,
  summary,
  isExpanded,
  onToggleExpanded,
  onNavigateToIssue,
  activeAnnotationId,
  targetText,
  getCandidates,
  isLoadingAI,
  hasFetchedAI,
  onRequestAISuggestions,
  onApplyCandidate,
  onDismissAnnotation,
}: IssuesPanelProps) {
  const [filter, setFilter] = useState<SeverityFilter>('all');

  // Filter annotations by selected severity
  const filteredAnnotations = useMemo(() => {
    if (filter === 'all') return annotations;
    return annotations.filter((ann) => ann.severity === filter);
  }, [annotations, filter]);

  const badgeSeverity = useMemo(() => getBadgeSeverity(summary), [summary]);

  const filterOptions: { value: SeverityFilter; label: string; count?: number }[] = [
    { value: 'all', label: 'All', count: summary?.total ?? 0 },
    { value: 'error', label: 'Errors', count: summary?.errors ?? 0 },
    { value: 'warning', label: 'Warnings', count: summary?.warnings ?? 0 },
    { value: 'info', label: 'Info', count: summary?.info ?? 0 },
  ];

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
            Issues
          </span>
          {summary && summary.total > 0 && (
            <IssuesBadge count={summary.total} severity={badgeSeverity} />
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
          {filterOptions.map((option) => (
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
                name="filter"
                value={option.value}
                checked={filter === option.value}
                onChange={() => setFilter(option.value)}
                className="hidden"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Issue List or Empty State */}
      <div className="flex-1 overflow-y-auto">
        {filteredAnnotations.length === 0 ? (
          <EmptyState filter={filter} totalAnnotations={annotations.length} />
        ) : (
          filteredAnnotations.map((annotation) => (
            <IssueRow
              key={annotation.id}
              annotation={annotation}
              onClick={() => onNavigateToIssue(annotation)}
              isActive={annotation.id === activeAnnotationId}
              lineNumber={getLineNumber(targetText, annotation.range.start, annotation.range.end)}
              candidates={getCandidates?.(annotation.id)}
              isLoadingAI={isLoadingAI?.(annotation.id)}
              hasFetchedAI={hasFetchedAI?.(annotation.id)}
              onRequestAI={onRequestAISuggestions ? () => onRequestAISuggestions(annotation.id) : undefined}
              onApplyCandidate={onApplyCandidate ? (candidate) => onApplyCandidate(annotation, candidate) : undefined}
              onDismiss={onDismissAnnotation ? () => onDismissAnnotation(annotation) : undefined}
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="h-10 px-4 border-t border-border flex items-center justify-between bg-background-secondary/50 shrink-0">
        <span className="text-[10px] font-medium text-foreground-faint">
          {filteredAnnotations.length} of {annotations.length} issues
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-medium text-foreground-faint">
            <kbd className="px-1 py-0.5 bg-background-tertiary rounded text-[9px] border border-border">F8</kbd>
            {' '}next
          </span>
        </div>
      </div>
    </aside>
  );
}

/**
 * Empty state component shown when no issues match the filter
 */
function EmptyState({ filter, totalAnnotations }: { filter: SeverityFilter; totalAnnotations: number }) {
  // Show success state only when there are truly no issues
  const isSuccess = totalAnnotations === 0;

  if (isSuccess) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-12 px-6 text-center">
        <div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center mb-4">
          <svg className="w-6 h-6 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="text-sm font-medium text-foreground">No issues found</p>
        <p className="text-[11px] text-foreground-muted mt-1">
          Your Kriolu text passes all quality checks
        </p>
      </div>
    );
  }

  // Filtered view with no results for this filter
  return (
    <div className="flex-1 flex flex-col items-center justify-center py-12 px-6 text-center">
      <div className="w-10 h-10 rounded-full bg-background-tertiary flex items-center justify-center mb-3">
        <svg className="w-5 h-5 text-foreground-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
        </svg>
      </div>
      <p className="text-sm font-medium text-foreground-muted">
        No {filter === 'error' ? 'errors' : filter === 'warning' ? 'warnings' : 'info'} found
      </p>
      <p className="text-[11px] text-foreground-faint mt-1">
        Try selecting a different filter
      </p>
    </div>
  );
}

/**
 * Collapsed toggle button shown when panel is collapsed
 * Rendered outside the panel in the parent layout
 */
export function IssuesPanelToggle({
  summary,
  isExpanded,
  onToggleExpanded,
}: {
  summary: CheckSummary | null;
  isExpanded: boolean;
  onToggleExpanded: () => void;
}) {
  if (isExpanded) return null;

  const badgeSeverity = getBadgeSeverity(summary);

  return (
    <button
      onClick={onToggleExpanded}
      className="fixed right-4 top-1/2 -translate-y-1/2 z-10 flex items-center gap-2 px-3 py-2 bg-background border border-border rounded-lg shadow-lg hover:bg-background-secondary transition-all"
      title="Open Issues Panel (Cmd+Shift+M)"
    >
      <svg className="w-4 h-4 text-foreground-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
      {summary && summary.total > 0 && (
        <IssuesBadge count={summary.total} severity={badgeSeverity} />
      )}
    </button>
  );
}
