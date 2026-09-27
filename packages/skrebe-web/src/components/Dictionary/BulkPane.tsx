"use client";

import { useRef, useState } from "react";
import type { DictEntry, DictMeta, Dialect } from "@papia/text-core";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import type { CorrectionFlag } from "@/lib/storage/db";
import {
  DATASET_DOT_TOKEN,
  DIALECT_VALUES,
  FLAG_VALUES,
} from "@/lib/dictionary-constants";
import { useDictionaryLabels } from "@/hooks/useDictionaryLabels";

const DOT_BG: Record<string, string> = {
  primary: "bg-primary",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
};

interface BulkPaneProps {
  /** The full set of currently-checked entries (display + summary list). */
  entries: DictEntry[];
  /** Lead-in summary: number of selected entries that are currently flagged. */
  flaggedCount: number;
  /** Lead-in summary: number of selected entries that already have a correction. */
  correctionCount: number;
  /** Available datasets (for the Move-to action grid). */
  datasets: DictMeta[];
  /** Subset of `datasets.id` valid as a move target (v1: peace-corps, community). */
  moveTargets: string[];
  activeProvider: string;
  onClearAll: () => void;
  onMarkResolved: () => void;
  onAddFlag: (flag: CorrectionFlag) => void;
  onChangeDialect: (dialect: Dialect) => void;
  onMoveTo: (datasetId: string) => void;
  onDelete: () => void;
}

/**
 * Right-pane swap shown when `checkedIds.size > 0`. Replaces `<EntryDetail>`.
 *
 * Layout (per FR-009 / T-12 AC):
 * - Eyebrow `BULK ACTION`
 * - 32px/700 "N entries selected"
 * - Muted lead-in summarizing flagged / correction breakdown
 * - Selection summary card with scrollable list + "Clear all" link
 * - 2×2 action grid (Mark resolved · Add flag · Change dialect · Move to dataset)
 * - Full-width destructive Delete row
 */
export function BulkPane({
  entries,
  flaggedCount,
  correctionCount,
  datasets,
  moveTargets,
  activeProvider,
  onClearAll,
  onMarkResolved,
  onAddFlag,
  onChangeDialect,
  onMoveTo,
  onDelete,
}: BulkPaneProps) {
  const count = entries.length;
  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-9 py-7">
        <p className="text-[10.5px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
          Bulk action
        </p>
        <h2 className="mt-2 text-[32px] leading-[1.1] font-bold tracking-[-0.02em] text-foreground">
          {count} {count === 1 ? "entry" : "entries"} selected
        </h2>
        <p className="mt-2 text-[14px] text-foreground-muted">
          <span className="font-mono">{flaggedCount}</span> flagged ·{" "}
          <span className="font-mono">{correctionCount}</span> with corrections
        </p>

        <SelectionSummary entries={entries} onClearAll={onClearAll} />

        <p className="mt-6 mb-2 text-[10.5px] font-bold tracking-[0.05em] text-foreground-muted uppercase">
          Apply to all {count}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <ActionTile
            label="Mark resolved"
            sub="Clear flags on selected entries"
            onClick={onMarkResolved}
            iconPath="M4 8l3 3 5-5"
          />
          <AddFlagTile onPick={onAddFlag} />
          <ChangeDialectTile onPick={onChangeDialect} />
          <MoveDatasetTile
            datasets={datasets.filter(
              (d) => moveTargets.includes(d.id) && d.id !== activeProvider
            )}
            onPick={onMoveTo}
          />
        </div>

        <button
          type="button"
          onClick={onDelete}
          className="mt-4 flex w-full items-center justify-between rounded-md border border-[oklch(from_var(--destructive)_l_c_h/0.3)] bg-[oklch(from_var(--destructive)_l_c_h/0.04)] px-4 py-3 text-left text-destructive hover:bg-[oklch(from_var(--destructive)_l_c_h/0.08)]"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-[oklch(from_var(--destructive)_l_c_h/0.12)]">
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 14 14"
                fill="none"
                aria-hidden
              >
                <path
                  d="M3 4h8m-6 0V2.5h4V4m-4.5 0v7a1 1 0 001 1h5a1 1 0 001-1V4"
                  stroke="currentColor"
                  strokeWidth={1.3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <div>
              <p className="text-[13.5px] font-semibold">
                Delete {count} {count === 1 ? "entry" : "entries"}
              </p>
              <p className="text-[12px] text-foreground-muted">
                Removes corrections + community words. Cannot be undone.
              </p>
            </div>
          </div>
          <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none" aria-hidden>
            <path
              d="M4.5 3l3 3-3 3"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}

function SelectionSummary({
  entries,
  onClearAll,
}: {
  entries: DictEntry[];
  onClearAll: () => void;
}) {
  return (
    <div className="mt-5 rounded-md border border-border bg-background-secondary">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <span className="text-[10.5px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
          Selection
        </span>
        <button
          type="button"
          onClick={onClearAll}
          className="text-[11.5px] font-semibold text-primary hover:text-primary-hover"
        >
          Clear all
        </button>
      </div>
      <ul className="max-h-[200px] overflow-y-auto px-3 py-2">
        {entries.map((entry) => {
          const dot =
            DOT_BG[DATASET_DOT_TOKEN[entry.sourceId] ?? "primary"] ??
            "bg-primary";
          return (
            <li
              key={`${entry.sourceId}-${entry.headword}`}
              className="flex items-center gap-2 py-1 text-[12.5px] text-foreground"
            >
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${dot}`}
                aria-hidden
              />
              <span className="truncate font-semibold">{entry.headword}</span>
              {entry.definitions[0] ? (
                <span className="ml-auto truncate text-foreground-muted">
                  {entry.definitions[0].gloss}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ActionTile({
  label,
  sub,
  onClick,
  iconPath,
}: {
  label: string;
  sub: string;
  onClick: () => void;
  iconPath: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2.5 text-left hover:bg-background-secondary"
    >
      <span className="grid h-7 w-7 place-items-center rounded-md bg-primary-muted text-primary">
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 14 14"
          fill="none"
          aria-hidden
        >
          <path
            d={iconPath}
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-foreground">
          {label}
        </p>
        <p className="truncate text-[11.5px] text-foreground-muted">{sub}</p>
      </div>
      <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none" aria-hidden>
        <path
          d="M4.5 3l3 3-3 3"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

function AddFlagTile({ onPick }: { onPick: (flag: CorrectionFlag) => void }) {
  const dictLabels = useDictionaryLabels();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOnClickOutside(ref, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <ActionTile
        label="Add flag…"
        sub="Tag every selected entry"
        onClick={() => setOpen((v) => !v)}
        iconPath="M3 12V3l5 1.5L13 3v6l-5 1.5L3 9"
      />
      {open ? (
        <ul
          role="menu"
          className="absolute top-full right-0 z-30 mt-1 w-48 rounded-md border border-border bg-popover py-1 shadow-md"
        >
          {FLAG_VALUES.map((flag) => (
            <li key={flag}>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onPick(flag);
                  setOpen(false);
                }}
                className="block w-full px-3 py-1.5 text-left text-[13px] text-foreground-muted hover:bg-background-secondary hover:text-foreground"
              >
                {dictLabels.flag(flag)}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ChangeDialectTile({ onPick }: { onPick: (dialect: Dialect) => void }) {
  const dictLabels = useDictionaryLabels();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOnClickOutside(ref, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <ActionTile
        label="Change dialect"
        sub="Set badiu / sanpajudu / common"
        onClick={() => setOpen((v) => !v)}
        iconPath="M2 7h10M7 2v10"
      />
      {open ? (
        <ul
          role="menu"
          className="absolute top-full right-0 z-30 mt-1 w-56 rounded-md border border-border bg-popover py-1 shadow-md"
        >
          {DIALECT_VALUES.map((dialect) => (
            <li key={dialect}>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onPick(dialect);
                  setOpen(false);
                }}
                className="block w-full px-3 py-1.5 text-left text-[13px] text-foreground-muted hover:bg-background-secondary hover:text-foreground"
              >
                {dictLabels.dialect(dialect)}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function MoveDatasetTile({
  datasets,
  onPick,
}: {
  datasets: DictMeta[];
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOnClickOutside(ref, () => setOpen(false));
  const disabled = datasets.length === 0;
  return (
    <div ref={ref} className="relative">
      <ActionTile
        label="Move to dataset"
        sub={
          disabled
            ? "No target available"
            : `Pick from ${datasets.length} dataset${
                datasets.length === 1 ? "" : "s"
              }`
        }
        onClick={() => !disabled && setOpen((v) => !v)}
        iconPath="M2 9l5-5 5 5M7 4v8"
      />
      {open ? (
        <ul
          role="menu"
          className="absolute top-full right-0 z-30 mt-1 w-56 rounded-md border border-border bg-popover py-1 shadow-md"
        >
          {datasets.map((d) => {
            const dot =
              DOT_BG[DATASET_DOT_TOKEN[d.id] ?? "primary"] ?? "bg-primary";
            return (
              <li key={d.id}>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onPick(d.id);
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] text-foreground-muted hover:bg-background-secondary hover:text-foreground"
                >
                  <span
                    className={`inline-block h-1.5 w-1.5 rounded-full ${dot}`}
                    aria-hidden
                  />
                  <span className="flex-1">{d.name}</span>
                  <span className="font-mono text-[11px] text-foreground-faint">
                    {d.entryCount.toLocaleString()}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
