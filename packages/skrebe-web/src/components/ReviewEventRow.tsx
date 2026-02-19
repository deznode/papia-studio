'use client';

import type { ReviewEvent } from '@papia/text-core';

interface ReviewEventRowProps {
  event: ReviewEvent;
}

/** Time thresholds for relative formatting (in seconds) */
const TIME_UNITS = [
  { threshold: 3600, divisor: 60, suffix: 'm ago' },
  { threshold: 86400, divisor: 3600, suffix: 'h ago' },
  { threshold: 2592000, divisor: 86400, suffix: 'd ago' },
] as const;

function formatRelativeTime(timestamp: string): string {
  const seconds = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);

  if (seconds < 60) return 'just now';

  for (const { threshold, divisor, suffix } of TIME_UNITS) {
    if (seconds < threshold) {
      return `${Math.floor(seconds / divisor)}${suffix}`;
    }
  }

  return new Date(timestamp).toLocaleDateString();
}

/** Color mapping for event type dots */
const DOT_COLORS: Record<ReviewEvent['type'], string> = {
  approved: 'bg-success',
  generated: 'bg-primary',
  edited: 'bg-warning',
  rejected: 'bg-destructive',
  created: 'bg-foreground-faint',
  accepted: 'bg-foreground-faint',
};

/** Left border accent colors per event type */
const ACCENT_CLASSES: Record<ReviewEvent['type'], string> = {
  approved: 'border-l-2 border-l-success',
  generated: 'border-l-2 border-l-primary',
  edited: 'border-l-2 border-l-warning',
  rejected: 'border-l-2 border-l-destructive',
  created: 'border-l-2 border-l-foreground-faint',
  accepted: 'border-l-2 border-l-foreground-faint',
};

/** Short human-readable type badge labels */
const TYPE_LABELS: Record<ReviewEvent['type'], string> = {
  created: 'Created',
  generated: 'Generated',
  edited: 'Edited',
  accepted: 'Accepted',
  rejected: 'Rejected',
  approved: 'Approved',
};

/** Primary one-line description */
function getPrimaryDescription(event: ReviewEvent): string {
  const data = event.data ?? {};
  switch (event.type) {
    case 'created':
      return 'Document created';
    case 'generated':
      return data.model ? `via ${data.model}` : 'Translation generated';
    case 'accepted':
      return 'Applied fix';
    case 'rejected':
      return data.ruleId ? `Dismissed: ${data.ruleId}` : 'Dismissed suggestion';
    case 'edited':
      return 'Segment edited';
    case 'approved':
      return 'Segment approved';
    default:
      return event.type;
  }
}

/** Secondary detail line — returns null when nothing extra to show */
function getSecondaryDetail(event: ReviewEvent): string | null {
  const data = event.data ?? {};
  if (event.type === 'accepted' && data.original && data.replacement) {
    return `${data.original} → ${data.replacement}`;
  }
  return null;
}

export function ReviewEventRow({ event }: ReviewEventRowProps) {
  const secondaryDetail = getSecondaryDetail(event);

  return (
    <div
      className={`group flex items-start gap-3 min-h-10 px-4 hover:bg-background-secondary transition-colors border-b border-border/50 last:border-0 ${ACCENT_CLASSES[event.type]}`}
    >
      {/* Type-colored dot */}
      <div className="shrink-0 mt-3.5">
        <div className={`size-2 rounded-full ${DOT_COLORS[event.type]}`} />
      </div>

      {/* Main content column */}
      <div className="flex-1 min-w-0 flex flex-col justify-center py-2.5">
        {/* Type badge + primary description */}
        <div className="flex items-baseline gap-1.5 leading-tight">
          <span className="text-[9px] font-bold uppercase tracking-wider text-foreground-faint shrink-0">
            {TYPE_LABELS[event.type]}
          </span>
          <p className="text-[12px] font-medium text-foreground truncate">
            {getPrimaryDescription(event)}
          </p>
        </div>

        {/* Secondary detail: original → replacement for accepted events */}
        {secondaryDetail && (
          <p className="text-[11px] font-mono text-foreground-muted mt-0.5 truncate">
            {secondaryDetail}
          </p>
        )}

        {/* Timestamp + segment pill */}
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-[10px] text-foreground-faint">
            {formatRelativeTime(event.timestamp)}
          </span>
          {event.segmentId && (
            <span className="bg-background-tertiary rounded px-1.5 py-0.5 text-[10px] font-mono text-foreground-muted leading-none">
              #{event.segmentId.slice(0, 6)}
            </span>
          )}
        </div>
      </div>

      {/* Hover-revealed copy action */}
      {event.segmentId && (
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(event.segmentId!)}
          className="hidden group-hover:flex shrink-0 items-center self-center p-1 text-foreground-faint hover:text-foreground-muted transition-colors"
          aria-label="Copy segment ID"
          title="Copy segment ID"
        >
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
        </button>
      )}
    </div>
  );
}
