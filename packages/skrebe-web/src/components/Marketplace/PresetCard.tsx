/**
 * PresetCard — single-preset card on the marketplace grid (spec-043 T-11, FR-002).
 *
 * Dumb-component pattern: the parent supplies the catalog `entry` plus the
 * matching `installed` record (or `undefined`). The card renders install
 * state from those props rather than subscribing to Dexie itself — keeps
 * the card list O(1) re-renders when one preset's state changes.
 *
 * Update-state derivation (vs catalog `latestVersion`) lands in Wave 5 (T-19);
 * for now the card surfaces only `Install` / `Installed`.
 */

"use client";

import { type KeyboardEvent, type ReactNode } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";
import type {
  IndexEntry,
  InstalledPreset,
  PresetDialect,
} from "@papia/text-core";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";

interface PresetCardProps {
  entry: IndexEntry;
  /** Matching installed record, or `undefined` when not installed. */
  installed?: InstalledPreset;
  onOpen: (entry: IndexEntry) => void;
}

const MAX_VISIBLE_DIALECTS = 3;

function formatDialect(d: PresetDialect): string {
  // The schema is hyphenated kebab-case (e.g. "sao-vicente") — render with
  // a regular space and Title Case so they read well in the chip strip.
  return d
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function PresetCard({
  entry,
  installed,
  onOpen,
}: PresetCardProps): ReactNode {
  const handleKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen(entry);
    }
  };

  const installState: "not-installed" | "installed" = installed
    ? "installed"
    : "not-installed";

  const visibleDialects = entry.dialects.slice(0, MAX_VISIBLE_DIALECTS);
  const overflowDialects = entry.dialects.length - visibleDialects.length;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open ${entry.name} details`}
      onClick={() => onOpen(entry)}
      onKeyDown={handleKey}
      className={cn(
        "group flex h-full cursor-pointer flex-col rounded-lg border border-border bg-card text-card-foreground shadow-sm transition-colors",
        "hover:border-border hover:bg-background-tertiary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      )}
      data-testid={`preset-card-${entry.id}`}
    >
      <div className="flex flex-1 flex-col gap-3 p-4">
        {/* Header: name + state */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-semibold text-foreground">
              {entry.name}
            </h3>
            {entry.nameKriolu && (
              <p className="truncate text-xs text-foreground-muted">
                {entry.nameKriolu}
              </p>
            )}
          </div>
          {entry.featured && (
            <Badge
              variant="default"
              className="shrink-0"
              aria-label="Recommended preset"
            >
              <Sparkles className="mr-1 h-3 w-3" />
              Recommended
            </Badge>
          )}
        </div>

        {/* Description (2-line clamp) */}
        <p
          className="text-xs text-foreground-muted"
          style={{
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {entry.description}
        </p>

        {/* Metadata strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="text-[10px]">
            {entry.domain}
          </Badge>
          {visibleDialects.map((d) => (
            <Badge
              key={d}
              variant="secondary"
              className="text-[10px] font-normal"
            >
              {formatDialect(d)}
            </Badge>
          ))}
          {overflowDialects > 0 && (
            <Badge
              variant="secondary"
              className="text-[10px] font-normal"
              aria-label={`${overflowDialects} more dialects`}
            >
              +{overflowDialects}
            </Badge>
          )}
        </div>

        {/* Footer: ALUPEC + entry count + install state */}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <div className="flex items-center gap-2 text-[11px] text-foreground-faint">
            <span>{entry.entryCount.toLocaleString()} entries</span>
            {entry.alupecValidated && (
              <span
                className="inline-flex items-center gap-0.5 text-success"
                title="ALUPEC validated"
                aria-label="ALUPEC validated"
              >
                <CheckCircle2 className="h-3 w-3" />
                ALUPEC
              </span>
            )}
          </div>

          {installState === "installed" ? (
            <Badge variant="success" className="text-[10px]">
              Installed
            </Badge>
          ) : (
            <span
              className="text-[11px] font-medium text-primary group-hover:underline"
              aria-hidden="true"
            >
              Install →
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
