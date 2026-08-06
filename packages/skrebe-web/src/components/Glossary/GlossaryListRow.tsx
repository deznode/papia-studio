"use client";

import { LANGUAGE, type GlossaryEntry } from "@papia/text-core";
import { PolicyChip } from "@/components/ui/PolicyChip";
import { XRefBadge } from "@/components/ui/XRefBadge";
import type { CollectionHit } from "@/lib/dictionary/cross-ref";
import { cn } from "@/lib/utils";

interface GlossaryListRowProps {
  entry: GlossaryEntry;
  selected: boolean;
  hits: readonly CollectionHit[];
  onSelect: (id: string) => void;
  onOpenHit: (hit: CollectionHit) => void;
}

/**
 * Spec 049 W6 / T-26 — single row in the `/glossary` editor list.
 *
 * Layout matches the `gx-glossary` artboard:
 *
 * | English source | PolicyChip sm | Kriolu mono targets | D badge ×N |
 *
 * The D badge appears when `dictHitsForTargets(targets)` returns ≥1 hit
 * (handled by the parent — this row is purely presentational). Tooltip
 * lists collection names (deduped). The em-dash is the empty state, per
 * artboard. Click on the D badge stops propagation so it doesn't also
 * select the row; selecting the row alone is done via the row body.
 */
export function GlossaryListRow({
  entry,
  selected,
  hits,
  onSelect,
  onOpenHit,
}: GlossaryListRowProps) {
  // Dedupe by collection name for the tooltip; the per-collection click
  // target picks the first writable hit which the parent resolves.
  const uniqueCollectionNames = Array.from(
    new Set(hits.map((h) => h.collectionName))
  );
  const tooltipLabel =
    uniqueCollectionNames.length > 0
      ? `in: ${uniqueCollectionNames.join(", ")}`
      : "No dictionary match";
  const showBadge = hits.length > 0;
  const multiHitCount = uniqueCollectionNames.length;

  // Click-through prefers the first writable hit. The parent owns the
  // writable check — we surface the resolved hit via `onOpenHit`.
  function handleOpen(event: React.MouseEvent) {
    event.stopPropagation();
    const target = hits[0];
    if (target) onOpenHit(target);
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      data-testid={`glossary-row-${entry.id}`}
      onClick={() => onSelect(entry.id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(entry.id);
        }
      }}
      className={cn(
        // Mobile: stack the cells (source → policy → targets → links) so a
        // 375px viewport never forces the desktop 4-column grid to overflow.
        // md:+ restores the artboard grid.
        "relative flex cursor-pointer flex-col gap-2 border-b border-border px-4 py-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:grid md:grid-cols-[1fr_110px_1.2fr_90px] md:items-center md:gap-0 md:px-6",
        selected
          ? "bg-primary-muted"
          : "bg-background hover:bg-background-secondary"
      )}
    >
      {selected ? (
        <span
          aria-hidden
          className="pointer-events-none absolute top-0 bottom-0 left-0 w-[3px] bg-primary"
        />
      ) : null}

      <div
        className={cn(
          "text-[14.5px] font-semibold",
          selected ? "text-primary" : "text-foreground"
        )}
      >
        {entry.source}
      </div>

      <div>
        <PolicyChip policy={entry.policy} size="sm" />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {entry.targets.map((target) => (
          <span
            key={target}
            lang={LANGUAGE.KRIOLU}
            className="rounded-[4px] border border-border bg-background-secondary px-2 py-px font-mono text-[13px] font-semibold text-foreground-muted"
          >
            {target}
          </span>
        ))}
      </div>

      <div className="flex items-center justify-start gap-1.5 md:justify-end">
        {showBadge ? (
          <button
            type="button"
            onClick={handleOpen}
            title={tooltipLabel}
            aria-label={`Open dictionary entry (${tooltipLabel})`}
            className="inline-flex items-center gap-1 rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <XRefBadge variant="d" title={tooltipLabel} />
            {multiHitCount > 1 ? (
              // Spec 065 FR-005: `--foreground-faint` clears 4.5:1 on the base
              // surfaces but not on the selected row's `bg-primary-muted` tint
              // (measured 4.06:1 in light). Step up to muted when selected —
              // the same move `DictionaryListRow` makes for its POS label.
              <span
                className={cn(
                  "font-mono text-[10.5px]",
                  selected ? "text-foreground-muted" : "text-foreground-faint"
                )}
              >
                ×{multiHitCount}
              </span>
            ) : null}
          </button>
        ) : (
          <span
            aria-hidden
            className={cn(
              "text-[11px]",
              selected ? "text-foreground-muted" : "text-foreground-faint"
            )}
          >
            —
          </span>
        )}
      </div>
    </div>
  );
}
