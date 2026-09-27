"use client";

import { useRef, useState } from "react";
import type { DictMeta } from "@papia/text-core";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import { DATASET_DOT_TOKEN, FLAG_VALUES } from "@/lib/dictionary-constants";
import { useDictionaryLabels } from "@/hooks/useDictionaryLabels";
import type { CorrectionFlag } from "@/lib/storage/db";
import type { DictionaryProgress } from "@/hooks/useDictionaryEntries";
import { DictionaryExport } from "./DictionaryExport";

interface WorkbenchToolbarProps {
  providers: DictMeta[];
  activeProvider: string;
  onSelectProvider: (id: string) => void;
  progress: DictionaryProgress;
  correctionCount: number;
  onAddWord: () => void;
  breadcrumb?: string;
  /**
   * Count of writable collections currently enabled as translation context
   * (spec-049 FR-005). When ≥1, a "Translation context: on" pill renders
   * between the breadcrumb and the progress cluster. When 0, the pill is
   * absent (parity with prompt-cache invariance — no UI noise when off).
   */
  translationContextCount?: number;
}

// Static map so Tailwind's JIT can statically discover the class strings.
const DOT_BG: Record<string, string> = {
  primary: "bg-primary",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
};

export function WorkbenchToolbar({
  providers,
  activeProvider,
  onSelectProvider,
  progress,
  correctionCount,
  onAddWord,
  breadcrumb = "Browse",
  translationContextCount = 0,
}: WorkbenchToolbarProps) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  useOnClickOutside(dropdownRef, () => setOpen(false));

  const active =
    providers.find((p) => p.id === activeProvider) ?? providers[0] ?? null;
  const activeDotClass = active
    ? (DOT_BG[DATASET_DOT_TOKEN[active.id] ?? "primary"] ?? "bg-primary")
    : "bg-primary";

  return (
    <div className="flex h-11 items-center gap-3 px-4">
      {/* Dataset pill (dropdown trigger) */}
      <div ref={dropdownRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="listbox"
          aria-expanded={open}
          className="flex items-center gap-1.5 rounded-[5px] bg-primary-muted px-2 py-1 text-[12.5px] font-semibold text-primary hover:opacity-90"
        >
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full ${activeDotClass}`}
            aria-hidden
          />
          <span>{active?.name ?? "Dataset"}</span>
          <span className="font-mono text-[11px] opacity-65">
            {active?.entryCount.toLocaleString() ?? "0"}
          </span>
          <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none" aria-hidden>
            <path
              d="M3 4.5l3 3 3-3"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        {open && (
          <ul
            role="listbox"
            aria-label="Select dataset"
            className="absolute top-full left-0 z-30 mt-1 w-60 rounded-md border border-border bg-popover py-1 shadow-md"
          >
            {providers.map((p) => {
              const isActive = p.id === activeProvider;
              const dot =
                DOT_BG[DATASET_DOT_TOKEN[p.id] ?? "primary"] ?? "bg-primary";
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onClick={() => {
                      onSelectProvider(p.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[13px] hover:bg-background-secondary ${
                      isActive
                        ? "bg-background-secondary font-semibold text-foreground"
                        : "text-foreground-muted"
                    }`}
                  >
                    <span
                      className={`inline-block h-1.5 w-1.5 rounded-full ${dot}`}
                      aria-hidden
                    />
                    <span className="flex-1">{p.name}</span>
                    <span className="font-mono text-[11px] text-foreground-faint">
                      {p.entryCount.toLocaleString()}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Breadcrumb */}
      <span aria-hidden className="text-foreground-faint">
        /
      </span>
      <span className="text-[12.5px] text-foreground-muted">{breadcrumb}</span>

      {/* Translation-context pill (spec-049 FR-005) — absent when 0 enabled */}
      {translationContextCount > 0 ? (
        <span
          role="status"
          aria-label={`${translationContextCount} ${
            translationContextCount === 1 ? "collection" : "collections"
          } enabled as translation context`}
          title={`${translationContextCount} ${
            translationContextCount === 1 ? "collection" : "collections"
          } enabled as translation context`}
          className="flex items-center gap-1.5 rounded-[5px] bg-[oklch(from_var(--success)_l_c_h/0.12)] px-2 py-1 text-[11.5px] font-semibold text-success"
        >
          <span
            className="inline-block h-1.5 w-1.5 rounded-full bg-success"
            aria-hidden
          />
          Translation context: on
          <span className="font-mono text-[10.5px] opacity-65">
            {translationContextCount}
          </span>
        </span>
      ) : null}

      {/* Progress */}
      <div className="ml-2 flex items-center gap-3">
        <div
          className="h-[5px] w-[120px] overflow-hidden rounded-full bg-background-tertiary"
          role="img"
          aria-label={`${progress.clean.toLocaleString()} clean entries, ${progress.needsReview.toLocaleString()} need review`}
        >
          <div className="flex h-full">
            <div
              className="h-full bg-success"
              style={{ width: `${progress.cleanPct}%` }}
              aria-hidden
            />
            <div
              className="h-full bg-warning"
              style={{ width: `${progress.needsReviewPct}%` }}
              aria-hidden
            />
          </div>
        </div>
        <span className="text-[11.5px] text-foreground-muted">
          <span className="font-mono">{progress.clean.toLocaleString()}</span>{" "}
          clean ·{" "}
          <span className="font-mono">
            {progress.needsReview.toLocaleString()}
          </span>{" "}
          need review
        </span>
      </div>

      {/* Right cluster */}
      <div className="ml-auto flex items-center gap-3">
        <DictionaryExport
          sourceId={activeProvider}
          correctionCount={correctionCount}
        />
        <button
          type="button"
          onClick={onAddWord}
          className="flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          <svg
            className="h-3.5 w-3.5"
            viewBox="0 0 14 14"
            fill="none"
            aria-hidden
          >
            <path
              d="M7 2v10M2 7h10"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          </svg>
          Add word
        </button>
      </div>
    </div>
  );
}

// ---------- Bulk-mode toolbar variant (FR-009) ----------

interface BulkToolbarProps {
  count: number;
  datasets: DictMeta[];
  /** Subset of `datasets.id` valid as "move target" (v1: peace-corps, community). */
  moveTargets: string[];
  activeProvider: string;
  onClose: () => void;
  onMarkResolved: () => void;
  onAddFlag: (flag: CorrectionFlag) => void;
  onMoveTo: (datasetId: string) => void;
  onDelete: () => void;
}

/**
 * Primary-tinted toolbar shown when `checkedIds.size > 0`. Replaces the
 * standard `<WorkbenchToolbar>` entirely.
 */
export function BulkToolbar({
  count,
  datasets,
  moveTargets,
  activeProvider,
  onClose,
  onMarkResolved,
  onAddFlag,
  onMoveTo,
  onDelete,
}: BulkToolbarProps) {
  return (
    <div
      className="flex h-11 items-center gap-3 border-b border-[oklch(from_var(--primary)_l_c_h/0.2)] bg-primary-muted px-4"
      role="toolbar"
      aria-label={`Bulk actions for ${count} selected ${
        count === 1 ? "entry" : "entries"
      }`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Clear selection"
        className="grid h-7 w-7 place-items-center rounded-md border border-[oklch(from_var(--primary)_l_c_h/0.25)] text-primary hover:bg-[oklch(from_var(--primary)_l_c_h/0.08)]"
      >
        <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none" aria-hidden>
          <path
            d="M3 3l6 6M9 3l-6 6"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        </svg>
      </button>
      <span className="text-[12.5px] font-semibold text-primary">
        {count} selected
      </span>
      <div className="mx-1 h-4 w-px bg-[oklch(from_var(--primary)_l_c_h/0.25)]" />
      <BulkActionButton onClick={onMarkResolved}>
        Mark resolved
      </BulkActionButton>
      <FlagPicker onPick={onAddFlag} />
      <DatasetPicker
        datasets={datasets.filter(
          (d) => moveTargets.includes(d.id) && d.id !== activeProvider
        )}
        onPick={onMoveTo}
      />
      <div className="mx-1 h-4 w-px bg-[oklch(from_var(--primary)_l_c_h/0.25)]" />
      <button
        type="button"
        onClick={onDelete}
        className="rounded-md border border-[oklch(from_var(--destructive)_l_c_h/0.3)] px-2.5 py-1 text-[12.5px] font-semibold text-destructive hover:bg-[oklch(from_var(--destructive)_l_c_h/0.08)]"
      >
        Delete
      </button>
    </div>
  );
}

function BulkActionButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-md border border-[oklch(from_var(--primary)_l_c_h/0.25)] px-2.5 py-1 text-[12.5px] font-semibold text-primary hover:bg-[oklch(from_var(--primary)_l_c_h/0.08)]"
    >
      {children}
    </button>
  );
}

function FlagPicker({ onPick }: { onPick: (flag: CorrectionFlag) => void }) {
  const dictLabels = useDictionaryLabels();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOnClickOutside(ref, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="rounded-md border border-[oklch(from_var(--primary)_l_c_h/0.25)] px-2.5 py-1 text-[12.5px] font-semibold text-primary hover:bg-[oklch(from_var(--primary)_l_c_h/0.08)]"
      >
        Add flag…
      </button>
      {open ? (
        <ul
          role="menu"
          className="absolute top-full left-0 z-30 mt-1 w-48 rounded-md border border-border bg-popover py-1 shadow-md"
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

function DatasetPicker({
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
      <button
        type="button"
        onClick={() => !disabled && setOpen((v) => !v)}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        className="rounded-md border border-[oklch(from_var(--primary)_l_c_h/0.25)] px-2.5 py-1 text-[12.5px] font-semibold text-primary hover:bg-[oklch(from_var(--primary)_l_c_h/0.08)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        Move to dataset…
      </button>
      {open ? (
        <ul
          role="menu"
          className="absolute top-full left-0 z-30 mt-1 w-56 rounded-md border border-border bg-popover py-1 shadow-md"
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
