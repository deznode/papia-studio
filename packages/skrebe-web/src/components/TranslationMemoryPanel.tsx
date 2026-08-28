"use client";

/**
 * TranslationMemoryPanel — Reference-class right panel (spec 057, G7).
 *
 * Structural sibling of `GlossaryPanel`: same docked `<aside>` / `embedded`
 * `<div>` chrome, shared `PanelHeader` / `PanelFooter`, `PanelSplitButton`.
 * Two stacked regions:
 *   1. "Matches for this paragraph" — bilingual only, `tmLookup` results for the
 *      source paragraph at the cursor, each insertable (the host owns the CM6
 *      dispatch via `onInsert`).
 *   2. "All memory" — both modes; scope toggle (Global / This document, session
 *      local) + search, browse rows with per-row delete and click-to-insert.
 *
 * Local-only, no network. Stored entries carry no band, so browse rows derive
 * one from `confidence` (`confidenceToBand`); match rows use the lookup band
 * (`lookupBandToDisplayBand`). See `lib/editor/tm-insert.ts`.
 */

import { useCallback, useMemo, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import {
  Check,
  Database,
  FileText,
  Search,
  SearchX,
  Trash2,
  X,
} from "lucide-react";
import type { BundleMode, TMEntry, TMLookupResult } from "@papia/text-core";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PanelCloseButton, PanelHeader } from "@/components/ui/PanelHeader";
import { PanelFooter } from "@/components/ui/PanelFooter";
import { PanelSplitButton } from "@/components/PanelSplitButton";
import {
  confidenceToBand,
  lookupBandToDisplayBand,
  DISPLAY_BAND_STYLES,
  type DisplayBand,
} from "@/lib/editor/tm-insert";

type Scope = "global" | "bundle";

/** `N entry` / `N entries`. */

/** Enter / Space activate a `role="button"` row, mirroring native click. */
function activateOnKey(e: KeyboardEvent, action: () => void) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    action();
  }
}

interface TranslationMemoryPanelProps {
  /** All stored entries, most-recently-updated first (from `useTranslationMemory`). */
  entries: TMEntry[];
  /** Global total — the onboarding state keys off this, not the filtered count. */
  count: number;
  /** Current bundle (drives "This document" scope + origin labelling). */
  bundleId: string;
  /** mono/bilingual — Region 1 is hidden entirely in monolingual mode. */
  mode: BundleMode;
  /** id → title for the bundle-origin tag; degrades gracefully when absent. */
  bundleNames?: Record<string, string>;

  // ── Region 1 (bilingual only; host computes from the cursor) ──
  /** 1-based paragraph index shown in the `¶ N` chip. */
  paragraphIndex?: number | null;
  /** The parallel source paragraph text at the cursor. */
  sourceContext?: string | null;
  /** Top `tmLookup` results for `sourceContext`. */
  paragraphMatches?: TMLookupResult[];
  /** Whether the active target paragraph already has text (drives confirm-replace). */
  activeTargetHasText?: boolean;

  // ── Actions ──
  onInsert: (entry: TMEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;

  // ── Chrome ──
  isExpanded: boolean;
  onToggleExpanded: () => void;
  embedded?: boolean;
  canSplit?: boolean;
  isSplitOpen?: boolean;
  onToggleSplit?: () => void;
}

export function TranslationMemoryPanel({
  entries,
  count,
  bundleId,
  mode,
  bundleNames,
  paragraphIndex,
  sourceContext,
  paragraphMatches,
  activeTargetHasText = false,
  onInsert,
  onDeleteEntry,
  onClearAll,
  isExpanded,
  onToggleExpanded,
  embedded = false,
  canSplit,
  isSplitOpen,
  onToggleSplit,
}: TranslationMemoryPanelProps) {
  const t = useTranslations("translationMemory");
  const tPanels = useTranslations("panels");
  const Wrapper = embedded ? "div" : "aside";

  // Session-local — not persisted, resets each editor open (FR-003).
  const [scope, setScope] = useState<Scope>("global");
  const [query, setQuery] = useState("");
  const [pendingInsert, setPendingInsert] = useState<TMEntry | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  /** Either insert immediately or guard a non-empty target with confirm-replace. */
  const requestInsert = useCallback(
    (entry: TMEntry) => {
      if (activeTargetHasText) setPendingInsert(entry);
      else onInsert(entry);
    },
    [activeTargetHasText, onInsert]
  );

  const scopeFiltered = useMemo(
    () =>
      scope === "bundle"
        ? entries.filter((e) => e.bundleId === bundleId)
        : entries,
    [entries, scope, bundleId]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return scopeFiltered;
    return scopeFiltered.filter(
      (e) =>
        e.sourceText.toLowerCase().includes(q) ||
        e.targetText.toLowerCase().includes(q)
    );
  }, [scopeFiltered, query]);

  const originLabel = useCallback(
    (id: string): string => {
      const named = bundleNames?.[id];
      if (named) return named;
      return id === bundleId
        ? t("originThisDocument")
        : t("originOtherDocument");
    },
    [bundleNames, bundleId, t]
  );

  const showRegion1 = mode === "bilingual" && count > 0 && !!sourceContext;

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
      {/* Header — dropped when embedded (BottomSheet supplies its own chrome) */}
      {!embedded && (
        <PanelHeader title={tPanels("tm")} count={count}>
          {canSplit && onToggleSplit && (
            <PanelSplitButton
              isActive={!!isSplitOpen}
              onClick={onToggleSplit}
            />
          )}
          <PanelCloseButton onClick={onToggleExpanded} label={t("collapse")} />
        </PanelHeader>
      )}

      {/* Body */}
      {count === 0 ? (
        <OnboardingEmpty />
      ) : (
        <div className="flex-1 overflow-y-auto">
          {showRegion1 && (
            <MatchesRegion
              paragraphIndex={paragraphIndex ?? null}
              sourceContext={sourceContext ?? ""}
              matches={paragraphMatches ?? []}
              onInsert={requestInsert}
            />
          )}

          {/* Region 2 controls */}
          <div className="flex flex-col gap-[9px] px-3 pt-3 pb-1">
            <ScopeToggle scope={scope} onChange={setScope} />
            <SearchInput query={query} onChange={setQuery} />
          </div>

          <div className="flex items-center justify-between px-3.5 pt-2 pb-1">
            <span className="text-[10px] font-bold tracking-wider text-foreground-faint uppercase">
              {t("allMemory")}
            </span>
            <span className="text-[10px] font-medium text-foreground-faint">
              {t("entryCount", { count: filtered.length })}
            </span>
          </div>

          {filtered.length === 0 ? (
            query.trim() ? (
              <SearchEmpty query={query} onClear={() => setQuery("")} />
            ) : (
              <ScopeEmpty onShowGlobal={() => setScope("global")} />
            )
          ) : (
            <ul role="list" className="pb-2">
              {filtered.map((entry) => (
                <AllMemoryRow
                  key={entry.id}
                  entry={entry}
                  origin={originLabel(entry.bundleId)}
                  isHovered={hoveredId === entry.id}
                  embedded={embedded}
                  onMouseEnter={() => setHoveredId(entry.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onInsert={() => requestInsert(entry)}
                  onDelete={() => onDeleteEntry(entry.id)}
                />
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Footer — hidden in onboarding + embedded */}
      {!embedded && count > 0 && (
        <PanelFooter label={t("entryCount", { count })}>
          <button
            onClick={() => setConfirmClear(true)}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-bold text-foreground-faint transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t("clearAll")}
          </button>
        </PanelFooter>
      )}

      {pendingInsert && (
        <ConfirmDialog
          title={t("replaceTitle")}
          message={t("replaceMessage")}
          confirmLabel={t("replaceConfirm")}
          onConfirm={() => {
            onInsert(pendingInsert);
            setPendingInsert(null);
          }}
          onCancel={() => setPendingInsert(null)}
        />
      )}

      {confirmClear && (
        <ConfirmDialog
          title={t("clearTitle")}
          message={t("clearMessage", { count })}
          confirmLabel={t("clearAll")}
          variant="destructive"
          onConfirm={() => {
            onClearAll();
            setConfirmClear(false);
          }}
          onCancel={() => setConfirmClear(false)}
        />
      )}
    </Wrapper>
  );
}

/* ─────────────────────────── Region 1 ─────────────────────────── */

function MatchesRegion({
  paragraphIndex,
  sourceContext,
  matches,
  onInsert,
}: {
  paragraphIndex: number | null;
  sourceContext: string;
  matches: TMLookupResult[];
  onInsert: (entry: TMEntry) => void;
}) {
  const t = useTranslations("translationMemory");
  return (
    <section
      className="m-3 rounded-xl border p-[11px]"
      style={{
        background: "oklch(from var(--primary) l c h / 0.04)",
        borderColor: "oklch(from var(--primary) l c h / 0.16)",
      }}
      aria-label={t("matchesHeading")}
    >
      <div className="flex items-center justify-between">
        <span
          className="text-[10px] font-bold tracking-[0.12em] uppercase"
          style={{ color: "var(--primary)" }}
        >
          {t("matchesHeading")}
        </span>
        {paragraphIndex != null && (
          <span className="rounded bg-background px-1.5 py-0.5 font-mono text-[10px] text-foreground-muted">
            ¶ {paragraphIndex}
          </span>
        )}
      </div>

      <div className="mt-2 rounded-lg border border-border bg-background px-[9px] py-[7px] text-[12px] text-foreground-muted">
        {sourceContext}
      </div>

      {matches.length === 0 ? (
        <div className="mt-2 flex items-center gap-1.5 text-[12px] text-foreground-faint">
          <SearchX className="h-3.5 w-3.5" aria-hidden="true" />
          {t("noParagraphMatches")}
        </div>
      ) : (
        <div className="mt-2 flex flex-col gap-1.5">
          {matches.map((m) => (
            <MatchRow
              key={m.entry.id}
              result={m}
              onInsert={() => onInsert(m.entry)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function MatchRow({
  result,
  onInsert,
}: {
  result: TMLookupResult;
  onInsert: () => void;
}) {
  const t = useTranslations("translationMemory");
  const band = lookupBandToDisplayBand(result.band);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onInsert}
      onKeyDown={(e) => activateOnKey(e, onInsert)}
      className="group flex cursor-pointer overflow-hidden rounded-[9px] border border-border bg-card transition-shadow hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <BandBar band={band} />
      <div className="min-w-0 flex-1 px-2.5 py-[9px]">
        <div className="truncate font-mono text-[13px] text-foreground">
          {result.entry.targetText}
        </div>
        <div className="mt-1 flex items-center gap-1.5">
          <BandChip band={band} label={result.band} />
          <span className="truncate text-[11px] text-foreground-faint">
            {result.entry.sourceText}
          </span>
        </div>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onInsert();
        }}
        aria-label={t("insertThis")}
        className="m-1.5 flex shrink-0 items-center gap-1 self-center rounded-[7px] px-2.5 py-[7px] text-[12.5px] font-semibold text-primary transition-colors hover:bg-[oklch(from_var(--primary)_l_c_h_/_0.18)]"
        style={{ background: "var(--primary-muted)" }}
      >
        {t("insert")}
        <kbd className="rounded border border-primary/30 px-1 font-mono text-[10px] leading-none">
          ⏎
        </kbd>
      </button>
    </div>
  );
}

/* ─────────────────────────── Region 2 rows ─────────────────────────── */

function AllMemoryRow({
  entry,
  origin,
  isHovered,
  embedded,
  onMouseEnter,
  onMouseLeave,
  onInsert,
  onDelete,
}: {
  entry: TMEntry;
  origin: string;
  isHovered: boolean;
  embedded: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onInsert: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("translationMemory");
  const band = confidenceToBand(entry.confidence);
  const pct = `${Math.round(entry.confidence * 100)}%`;
  return (
    <li
      role="button"
      tabIndex={0}
      onClick={onInsert}
      onKeyDown={(e) => activateOnKey(e, onInsert)}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={`flex cursor-pointer overflow-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
        isHovered ? "bg-background-secondary" : ""
      }`}
    >
      <BandBar band={band} />
      <div className="min-w-0 flex-1 py-[9px] pr-[9px] pl-[11px]">
        <div className="truncate text-[12.5px] text-foreground-muted">
          {entry.sourceText}
        </div>
        <div className="truncate font-mono text-[13px] text-foreground">
          {entry.targetText}
        </div>
        <div className="mt-1 flex items-center gap-1.5">
          <BandChip band={band} label={pct} />
          <span className="flex items-center gap-1 truncate text-[11px] text-foreground-faint">
            <span
              className="inline-block h-[5px] w-[5px] shrink-0 rounded-full"
              style={{ background: "var(--foreground-faint)" }}
              aria-hidden="true"
            />
            {origin}
          </span>
        </div>
      </div>
      {(isHovered || embedded) && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          aria-label={t("deleteEntry")}
          className={`m-1 flex shrink-0 items-center justify-center self-center rounded text-foreground-faint transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
            embedded ? "h-11 w-11" : "h-7 w-7"
          }`}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

/* ─────────────────────────── Controls ─────────────────────────── */

function ScopeToggle({
  scope,
  onChange,
}: {
  scope: Scope;
  onChange: (s: Scope) => void;
}) {
  const t = useTranslations("translationMemory");
  return (
    <div
      role="tablist"
      aria-label={t("scope")}
      className="flex rounded-lg border border-border bg-background-secondary p-[3px]"
    >
      {(
        [
          ["global", t("scopeGlobal")],
          ["bundle", t("scopeBundle")],
        ] as const
      ).map(([value, label]) => {
        const active = scope === value;
        return (
          <button
            key={value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(value)}
            className={`flex-1 rounded-md py-1 text-[11px] transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
              active
                ? "bg-background font-semibold text-foreground shadow-sm"
                : "text-foreground-muted hover:text-foreground"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

function SearchInput({
  query,
  onChange,
}: {
  query: string;
  onChange: (v: string) => void;
}) {
  const t = useTranslations("translationMemory");
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-2 focus-within:border-[oklch(from_var(--primary)_l_c_h_/_0.5)]">
      <Search
        className="h-3.5 w-3.5 shrink-0 text-foreground-faint"
        aria-hidden="true"
      />
      <input
        type="text"
        value={query}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t("search")}
        aria-label={t("searchLabel")}
        className="min-w-0 flex-1 bg-transparent text-[12px] text-foreground placeholder:text-foreground-faint focus:outline-none"
      />
      {query && (
        <button
          onClick={() => onChange("")}
          aria-label={t("clearSearch")}
          className="shrink-0 rounded p-0.5 text-foreground-faint transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/* ─────────────────────────── Band primitives ─────────────────────────── */

function BandBar({ band }: { band: DisplayBand }) {
  return (
    <div
      className="w-1 shrink-0 self-stretch"
      style={{ background: DISPLAY_BAND_STYLES[band].bar }}
      aria-hidden="true"
    />
  );
}

function BandChip({ band, label }: { band: DisplayBand; label: string }) {
  const s = DISPLAY_BAND_STYLES[band];
  return (
    <span
      className="rounded-[5px] px-1.5 py-0.5 font-mono text-[10.5px] font-bold"
      style={{ background: s.chipBg, color: s.chipText }}
    >
      {label}
    </span>
  );
}

/* ─────────────────────────── Empty states ─────────────────────────── */

function OnboardingEmpty() {
  const t = useTranslations("translationMemory");
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-[54px] w-[54px] items-center justify-center rounded-xl bg-background-tertiary">
        <Database
          className="h-6 w-6 text-foreground-muted"
          aria-hidden="true"
        />
      </div>
      <p className="text-sm font-medium text-foreground-muted">
        {t("emptyTitle")}
      </p>
      <p className="mt-1 max-w-[15rem] text-[11px] text-foreground-faint">
        {t("emptyBody")}
      </p>
      <div className="mt-4 flex items-center gap-1.5 rounded-full bg-background-secondary px-2.5 py-1 text-[10px] font-medium text-foreground-faint">
        <Check className="h-3 w-3" aria-hidden="true" />
        {t("emptyHint")}
      </div>
    </div>
  );
}

function ScopeEmpty({ onShowGlobal }: { onShowGlobal: () => void }) {
  const t = useTranslations("translationMemory");
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <FileText
        className="mb-2 h-6 w-6 text-foreground-faint"
        aria-hidden="true"
      />
      <p className="text-[12px] font-medium text-foreground-muted">
        {t("emptyBundleTitle")}
      </p>
      <p className="mt-1 max-w-[15rem] text-[11px] text-foreground-faint">
        {t("emptyBundleBody")}
      </p>
      <button
        onClick={onShowGlobal}
        className="mt-3 rounded-md bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {t("showGlobal")}
      </button>
    </div>
  );
}

function SearchEmpty({
  query,
  onClear,
}: {
  query: string;
  onClear: () => void;
}) {
  const t = useTranslations("translationMemory");
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <SearchX
        className="mb-2 h-6 w-6 text-foreground-faint"
        aria-hidden="true"
      />
      <p className="text-[12px] font-medium text-foreground-muted">
        {t("noMatches", { query })}
      </p>
      <p className="mt-1 max-w-[15rem] text-[11px] text-foreground-faint">
        {t("noMatchesHint")}
      </p>
      <button
        onClick={onClear}
        className="mt-3 rounded-md border border-border px-3 py-1.5 text-[11px] font-bold text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {t("clearSearch")}
      </button>
    </div>
  );
}
