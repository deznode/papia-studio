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

/** Human-readable event descriptions */
function getEventDescription(event: ReviewEvent): string {
  const data = event.data ?? {};
  switch (event.type) {
    case 'created':
      return 'Document created';
    case 'generated':
      return `Translation generated${data.model ? ` (${data.model})` : ''}`;
    case 'accepted':
      return data.original && data.replacement
        ? `Applied fix: ${data.original} → ${data.replacement}`
        : 'Applied fix';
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

export function ReviewEventRow({ event }: ReviewEventRowProps) {
  return (
    <div className="group flex items-start gap-3 min-h-10 px-3 hover:bg-background-secondary transition-colors border-b border-border/50 last:border-0">
      {/* Type-colored dot */}
      <div className="shrink-0 mt-3.5">
        <div className={`size-2 rounded-full ${DOT_COLORS[event.type]}`} />
      </div>

      {/* Description and segment info */}
      <div className="flex-1 min-w-0 flex flex-col justify-center py-2">
        <p className="text-[13px] font-medium leading-tight text-foreground truncate">
          {getEventDescription(event)}
        </p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <p className="text-[10px] text-foreground-faint">
            {formatRelativeTime(event.timestamp)}
          </p>
          {event.segmentId && (
            <span className="text-[10px] text-foreground-faint font-mono">
              #{event.segmentId.slice(0, 6)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
