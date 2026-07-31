"use client";

import { useState, useMemo } from "react";
import type {
  Annotation,
  CheckSummary,
  SuggestionCandidate,
} from "@papia/text-core";
import { IssuesBadge } from "./IssuesBadge";
import { IssueRow } from "./IssueRow";
import { PanelSplitButton } from "@/components/PanelSplitButton";

type SeverityFilter = "all" | "error" | "warning" | "info";
type BadgeSeverity = "success" | "error" | "warning" | "info";

/** Determine badge severity based on check summary */
function getBadgeSeverity(summary: CheckSummary | null): BadgeSeverity {
  if (!summary || summary.total === 0) return "success";
  if (summary.errors > 0) return "error";
  if (summary.warnings > 0) return "warning";
  return "info";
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
  onApplyCandidate?: (
    annotation: Annotation,
    candidate: SuggestionCandidate
  ) => void;
  /** Dismiss/reject an annotation */
  onDismissAnnotation?: (annotation: Annotation) => void;
  /** Add flagged word to user dictionary (ALUPEC annotations only) */
  onAddToWordList?: (annotation: Annotation) => void;
  /**
   * Spec 050 T-18: run a single-paragraph proofread for the paragraph the
   * annotation belongs to. Only wired up by the monolingual editor mount;
   * IssuesPanel itself stays bundle-mode agnostic — the prop just doesn't
   * get passed in for bilingual editors.
   */
  onProofreadParagraph?: (annotation: Annotation) => void;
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
 * Calculate line number from character position in text.
 * Returns 0 for document-level annotations (start === 0, end === 0).
 */
function getLineNumber(text: string, start: number, end: number): number {
  // Document-level sentinel: zero-length at position 0
  if (start === 0 && end === 0) return 0;
  const lines = text.slice(0, start).split("\n");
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
  onAddToWordList,
  onProofreadParagraph,
  embedded = false,
  canSplit,
  isSplitOpen,
  onToggleSplit,
}: IssuesPanelProps) {
  const [filter, setFilter] = useState<SeverityFilter>("all");

  // Filter annotations by selected severity
  const filteredAnnotations = useMemo(() => {
    if (filter === "all") return annotations;
    return annotations.filter((ann) => ann.severity === filter);
  }, [annotations, filter]);

  const badgeSeverity = useMemo(() => getBadgeSeverity(summary), [summary]);

  const filterOptions: {
    value: SeverityFilter;
    label: string;
    count?: number;
  }[] = [
    { value: "all", label: "All", count: summary?.total ?? 0 },
    { value: "error", label: "Errors", count: summary?.errors ?? 0 },
    { value: "warning", label: "Warnings", count: summary?.warnings ?? 0 },
    { value: "info", label: "Info", count: summary?.info ?? 0 },
  ];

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
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-border px-4">
          <div className="flex items-center gap-2.5">
            <span className="text-[10.5px] font-bold tracking-wider text-foreground-faint uppercase">
              Issues
            </span>
            {summary && summary.total > 0 && (
              <IssuesBadge count={summary.total} severity={badgeSeverity} />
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
              className="rounded-md p-1.5 text-foreground-muted transition-colors hover:bg-background-secondary hover:text-foreground"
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

      {/* Filter Tabs */}
      <div className="shrink-0 border-b border-border p-3">
        <div className="flex h-9 w-full items-center justify-center rounded-lg bg-background-tertiary p-1">
          {filterOptions.map((option) => (
            <label
              key={option.value}
              className={`flex h-full grow cursor-pointer items-center justify-center rounded-md px-2 text-[11.5px] font-semibold transition-all ${
                filter === option.value
                  ? "bg-background text-primary shadow-sm"
                  : "text-foreground-muted hover:text-foreground"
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
              lineNumber={getLineNumber(
                targetText,
                annotation.range.start,
                annotation.range.end
              )}
              candidates={getCandidates?.(annotation.id)}
              isLoadingAI={isLoadingAI?.(annotation.id)}
              hasFetchedAI={hasFetchedAI?.(annotation.id)}
              onRequestAI={
                onRequestAISuggestions
                  ? () => onRequestAISuggestions(annotation.id)
                  : undefined
              }
              onApplyCandidate={
                onApplyCandidate
                  ? (candidate) => onApplyCandidate(annotation, candidate)
                  : undefined
              }
              onDismiss={
                onDismissAnnotation
                  ? () => onDismissAnnotation(annotation)
                  : undefined
              }
              onAddToWordList={
                onAddToWordList &&
                annotation.type === "alupec" &&
                annotation.data?.found
                  ? () => onAddToWordList(annotation)
                  : undefined
              }
              onProofreadParagraph={
                onProofreadParagraph
                  ? () => onProofreadParagraph(annotation)
                  : undefined
              }
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="flex h-11 shrink-0 items-center justify-between border-t border-border bg-background-secondary/50 px-4">
        <span className="text-[10.5px] font-medium text-foreground-faint">
          {filteredAnnotations.length} of {annotations.length} issues
        </span>
        {!embedded && (
          <div className="flex items-center gap-1.5">
            <span className="text-[10.5px] font-medium text-foreground-faint">
              <kbd className="rounded border border-border bg-background-tertiary px-1.5 py-0.5 font-mono text-[9px]">
                F8
              </kbd>{" "}
              next
            </span>
          </div>
        )}
      </div>
    </Wrapper>
  );
}

/**
 * Empty state component shown when no issues match the filter
 */
const FILTER_LABELS: Record<SeverityFilter, string> = {
  all: "issues",
  error: "errors",
  warning: "warnings",
  info: "info",
};

function EmptyState({
  filter,
  totalAnnotations,
}: {
  filter: SeverityFilter;
  totalAnnotations: number;
}) {
  if (totalAnnotations === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-success/10">
          <svg
            className="h-6 w-6 text-success"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 13l4 4L19 7"
            />
          </svg>
        </div>
        <p className="text-sm font-medium text-foreground">No issues found</p>
        <p className="mt-1 text-[11px] text-foreground-muted">
          Your Kriolu text passes all quality checks
        </p>
      </div>
    );
  }

  return (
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
            d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
          />
        </svg>
      </div>
      <p className="text-sm font-medium text-foreground-muted">
        No {FILTER_LABELS[filter]} found
      </p>
      <p className="mt-1 text-[11px] text-foreground-faint">
        Try selecting a different filter
      </p>
    </div>
  );
}
