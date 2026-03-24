'use client';

import { useState } from 'react';
import type { Annotation, SuggestionCandidate } from '@papia/text-core';

/** Badge label for each source type */
const SOURCE_LABELS: Record<SuggestionCandidate['source'], string> = {
  tm: 'Memory',
  alupec: 'ALUPEC',
  glossary: 'Glossary',
  ai: 'AI',
};

/** Tailwind classes for source badges */
const BADGE_CLASSES: Record<SuggestionCandidate['source'], string> = {
  tm: 'bg-success/15 text-success',
  alupec: 'bg-destructive/15 text-destructive',
  glossary: 'bg-warning/15 text-warning',
  ai: 'bg-primary/15 text-primary',
};

interface IssueRowProps {
  /** The annotation to display */
  annotation: Annotation;
  /** Click handler for navigation */
  onClick: () => void;
  /** Whether this row is currently active/selected */
  isActive?: boolean;
  /** Line number for display (optional) */
  lineNumber?: number;
  /** Suggestion candidates for this annotation */
  candidates?: SuggestionCandidate[];
  /** Whether AI suggestions are currently loading */
  isLoadingAI?: boolean;
  /** Whether AI suggestions have been fetched */
  hasFetchedAI?: boolean;
  /** Request AI suggestions for this annotation */
  onRequestAI?: () => void;
  /** Apply a candidate replacement */
  onApplyCandidate?: (candidate: SuggestionCandidate) => void;
  /** Dismiss/reject this annotation */
  onDismiss?: () => void;
  /** Add flagged word to user dictionary */
  onAddToWordList?: () => void;
}

/**
 * Format rule_id into human-readable form
 * e.g., "ALUPEC_CALQUE_MAS" -> "Calque Mas"
 */
function formatRuleId(ruleId: string): string {
  // Remove prefix and split by underscore
  const parts = ruleId.replace(/^ALUPEC_|^PRESERVATION_|^GLOSSARY_/, '').split('_');
  // Capitalize each part
  return parts.map((p) => p.charAt(0) + p.slice(1).toLowerCase()).join(' ');
}

/**
 * IssueRow - Single issue list item
 *
 * Displays severity dot, message, optional line number, and expandable
 * candidate suggestions. Click row to navigate; click chevron to expand.
 */
export function IssueRow({
  annotation,
  onClick,
  isActive = false,
  lineNumber,
  candidates = [],
  isLoadingAI = false,
  hasFetchedAI = false,
  onRequestAI,
  onApplyCandidate,
  onDismiss,
  onAddToWordList,
}: IssueRowProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const hasExpansion = candidates.length > 0 || (!hasFetchedAI && !!onRequestAI);

  return (
    <div className={`border-b border-border/50 last:border-0 ${isActive ? 'bg-primary/5' : ''}`}>
      {/* Main row — click navigates to issue */}
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
          }
        }}
        className={`group flex items-start gap-3 h-10 px-3 cursor-pointer transition-colors ${
          !isActive ? 'hover:bg-background-secondary' : ''
        }`}
      >
        {/* Severity shape: circle=error, triangle=warning, square=info */}
        <div className="shrink-0 mt-3" aria-label={`${annotation.severity} severity`}>
          <SeverityIcon severity={annotation.severity} />
        </div>

        {/* Message and rule name */}
        <div className="flex-1 min-w-0 flex flex-col justify-center h-full py-1.5">
          <p className="text-[13px] font-medium leading-tight text-foreground truncate">
            {annotation.message}
          </p>
          <p className="text-[10px] text-foreground-faint truncate mt-0.5">
            {formatRuleId(annotation.rule_id)}
          </p>
        </div>

        {/* Candidate count badge */}
        {candidates.length > 0 && (
          <div className="shrink-0 flex items-center h-full">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
              {candidates.length}
            </span>
          </div>
        )}

        {/* Line number pill */}
        {lineNumber !== undefined && (
          <div className="shrink-0 flex items-center h-full">
            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-background-tertiary text-foreground-muted text-[10px] font-mono group-hover:bg-primary/10 group-hover:text-primary transition-colors">
              {lineNumber === 0 ? 'Doc' : `L${lineNumber}`}
            </span>
          </div>
        )}

        {/* Add to dictionary button (visible on hover) */}
        {onAddToWordList && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddToWordList();
            }}
            className="shrink-0 hidden group-hover:flex items-center h-full p-1 text-foreground-faint hover:text-primary transition-colors"
            aria-label="Add to dictionary"
            title="Add to dictionary"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </button>
        )}

        {/* Dismiss button (visible on hover) */}
        {onDismiss && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDismiss();
            }}
            className="shrink-0 hidden group-hover:flex items-center h-full p-1 text-foreground-faint hover:text-destructive transition-colors"
            aria-label="Dismiss issue"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}

        {/* Expand/collapse chevron */}
        {hasExpansion && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded((prev) => !prev);
            }}
            className="shrink-0 flex items-center h-full p-1 text-foreground-muted hover:text-foreground transition-colors"
            aria-label={isExpanded ? 'Collapse suggestions' : 'Expand suggestions'}
          >
            <svg
              className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        )}
      </div>

      {/* Expanded candidate list */}
      {isExpanded && (
        <div className="px-3 pb-2 pt-1 bg-background-secondary/30">
          {candidates.map((candidate, i) => (
            <div
              key={`${candidate.source}-${candidate.text}-${i}`}
              className="flex items-center gap-2 py-1"
            >
              <span className={`shrink-0 inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${BADGE_CLASSES[candidate.source]}`}>
                {SOURCE_LABELS[candidate.source]}
              </span>
              <span className="flex-1 min-w-0 text-[12px] font-mono text-foreground truncate">
                {candidate.text}
              </span>
              {onApplyCandidate && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onApplyCandidate(candidate);
                  }}
                  className="shrink-0 px-2 py-0.5 text-[10px] font-medium text-primary hover:bg-primary/10 rounded transition-colors"
                >
                  Apply
                </button>
              )}
            </div>
          ))}

          {/* Get AI suggestions button */}
          {!hasFetchedAI && !isLoadingAI && onRequestAI && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRequestAI();
              }}
              className="w-full mt-1 py-1.5 text-[11px] font-medium text-primary hover:bg-primary/10 rounded transition-colors text-center"
            >
              Get AI suggestions
            </button>
          )}

          {/* Loading state */}
          {isLoadingAI && (
            <div className="flex items-center justify-center gap-2 py-1.5 text-[11px] text-foreground-muted">
              <svg className="w-3 h-3 animate-spin" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Loading suggestions…
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Severity shape icons for accessibility:
 * - error: filled circle (red)
 * - warning: filled triangle (amber)
 * - info: filled square (blue)
 */
function SeverityIcon({ severity }: { severity: Annotation['severity'] }) {
  switch (severity) {
    case 'error':
      return (
        <svg className="w-2.5 h-2.5" viewBox="0 0 10 10" aria-hidden="true">
          <circle cx="5" cy="5" r="5" className="fill-destructive" />
        </svg>
      );
    case 'warning':
      return (
        <svg className="w-2.5 h-2.5" viewBox="0 0 10 10" aria-hidden="true">
          <polygon points="5,0 10,10 0,10" className="fill-warning" />
        </svg>
      );
    case 'info':
      return (
        <svg className="w-2.5 h-2.5" viewBox="0 0 10 10" aria-hidden="true">
          <rect x="0" y="0" width="10" height="10" className="fill-primary" />
        </svg>
      );
  }
}
