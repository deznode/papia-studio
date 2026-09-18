"use client";

import type { DiffSegment } from "@papia/skrebe-editor";
import { useTranslations } from "next-intl";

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
  const tUi = useTranslations("ui");
  const hasChanges = segments.some(([type]) => type !== 0);

  return (
    <div>
      {label && (
        <p className="mb-1.5 text-[10px] font-bold tracking-wider text-foreground-faint uppercase">
          {label}
        </p>
      )}
      {hasChanges ? (
        <div className="max-h-40 overflow-y-auto rounded-md border border-border/50 bg-background-secondary/50 p-2 font-mono text-[13px] leading-relaxed">
          {segments.map(([type, text], i) => {
            if (type === -1) {
              // Spec 050 refactor W2: `del` uses an oklch-from-token bg with
              // 0.12 alpha (slightly stronger than the previous /10) for
              // legibility in light + dark modes via globals.css tokens.
              return (
                <del
                  key={i}
                  data-testid="inline-diff-del"
                  className="px-0.5 text-destructive no-underline"
                  style={{
                    background: "oklch(from var(--destructive) l c h / 0.12)",
                    borderRadius: "4px",
                  }}
                >
                  {text}
                </del>
              );
            }
            if (type === 1) {
              // Spec 050 refactor W2: `ins` matches `del` treatment with a
              // 0.16 alpha (slightly stronger to keep insertions perceptibly
              // dominant) plus a 2px left margin that gives breathing room
              // when a `del` immediately precedes an `ins`.
              return (
                <ins
                  key={i}
                  data-testid="inline-diff-ins"
                  className="px-0.5 text-success no-underline"
                  style={{
                    background: "oklch(from var(--success) l c h / 0.16)",
                    borderRadius: "4px",
                    marginLeft: "2px",
                  }}
                >
                  {text}
                </ins>
              );
            }
            return <span key={i}>{text}</span>;
          })}
        </div>
      ) : (
        <p className="px-2 py-3 text-[12px] text-foreground-faint italic">
          {tUi("noChanges")}
        </p>
      )}
    </div>
  );
}
