'use client';

import type { DiffSegment } from '@/hooks/useVersionHistory';

interface InlineDiffProps {
  /** Diff segments from fast-diff */
  segments: DiffSegment[];
  /** Label for the diff section */
  label?: string;
}

/**
 * InlineDiff - Renders character-level diff with semantic HTML
 *
 * Uses <del> for deletions (red), <ins> for insertions (green),
 * and <span> for equal text.
 */
export function InlineDiff({ segments, label }: InlineDiffProps) {
  const hasChanges = segments.some(([type]) => type !== 0);

  return (
    <div>
      {label && (
        <p className="text-[10px] font-bold uppercase tracking-wider text-foreground-faint mb-1.5">
          {label}
        </p>
      )}
      {hasChanges ? (
        <div className="max-h-40 overflow-y-auto text-[13px] leading-relaxed font-mono rounded-md bg-background-secondary/50 p-2 border border-border/50">
          {segments.map(([type, text], i) => {
            if (type === -1) {
              return (
                <del
                  key={i}
                  className="bg-destructive/10 text-destructive no-underline rounded-sm px-0.5"
                >
                  {text}
                </del>
              );
            }
            if (type === 1) {
              return (
                <ins
                  key={i}
                  className="bg-success/10 text-success no-underline rounded-sm px-0.5"
                >
                  {text}
                </ins>
              );
            }
            return <span key={i}>{text}</span>;
          })}
        </div>
      ) : (
        <p className="text-[12px] text-foreground-faint italic px-2 py-3">
          No changes
        </p>
      )}
    </div>
  );
}
