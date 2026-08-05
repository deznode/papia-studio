"use client";

import {
  forwardRef,
  useCallback,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { DictEntry } from "@papia/text-core";
import type { WordCorrection } from "@/lib/storage/db";
import {
  glossaryForEntry,
  type CrossRefIndex,
} from "@/lib/dictionary/cross-ref";
import { isUnverifiedEntry } from "@/lib/dictionary/visibility";
import { XRefBadge } from "@/components/ui/XRefBadge";
import { DictionaryListRow } from "./DictionaryListRow";

interface DictionaryListProps {
  /** Paginated entries (already filtered and overlaid by the hook). */
  entries: DictEntry[];
  /** Total filtered count across all pages. */
  totalCount: number;
  /** The hook's `filters.search` (i.e. the applied — not pending — query). */
  appliedQuery: string;
  /** Active letter filter (lowercase, "" when none). */
  letter: string;
  /** Currently selected entry id (headword). */
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Debounced query writer from the hook. */
  setQuery: (q: string) => void;
  /** Reactive correction lookup for per-row flag detection. */
  getCorrectionForWord: (word: string) => WordCorrection | undefined;
  /** Treat `confidence===0` entries as virtually flagged (ADR-0011). */
  // (always true — kept as an explicit signal so the row component stays pure)
  flagOnZeroConfidence?: boolean;
  /** Pagination. */
  page: number;
  pageCount: number;
  pageSize: number;
  setPage: (page: number) => void;
  /** Open the add-word modal pre-filled with the current query. */
  onAddNew?: (query: string) => void;
  /** Optional external ref to the search input (for `/` shortcut focus). */
  searchInputRef?: RefObject<HTMLInputElement | null>;
  /** Bulk selection set (per-row checked state derived from this). */
  checkedIds: Set<string>;
  onToggleCheck: (id: string) => void;
  /**
   * Entries suppressed by the spec 065 FR-001 default hide, `0` when the hide
   * is inactive. Non-zero renders the reveal affordance below the count row —
   * without it the list's total silently disagrees with the toolbar's, and the
   * only way back to the hidden rows is a sidebar checkbox nobody was pointed at.
   */
  hiddenCount?: number;
  /** Reveal them (turns on the `needs-review` facet). Required by `hiddenCount`. */
  onShowHidden?: () => void;
  /**
   * Live cross-ref index for the FR-001 per-row G badge + list-header legend
   * (spec 049 T-09). `null`/`undefined` while the underlying livequery loads
   * — rows render without badges, legend is hidden. Per-row lookup uses
   * `effectiveEnglish` (correction-overridden gloss) to honor Risk 2.
   */
  crossRefIndex?: CrossRefIndex | null;
  /**
   * FR-004 row kebab handler (spec 049 T-18). When defined, each row renders
   * a 3-dot kebab on hover with a "Create glossary policy" item. The list
   * forwards the row's entry to the workbench so it can prefill the modal.
   * Pass `undefined` to hide the kebab entirely.
   */
  onCreateGlossaryPolicy?: (entry: DictEntry) => void;
}

const SearchInput = forwardRef<
  HTMLInputElement,
  {
    value: string;
    onChange: (v: string) => void;
    active: boolean;
    onClear: () => void;
  }
>(function SearchInput({ value, onChange, active, onClear }, ref) {
  return (
    <div
      className={`flex h-8 items-center gap-2 rounded-md border px-2 text-[13px] transition-colors ${
        active ? "border-primary" : "border-border"
      }`}
    >
      <svg
        className="h-3.5 w-3.5 text-foreground-faint"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden
      >
        <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth={1.5} />
        <path
          d="M10.5 10.5L13 13"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      </svg>
      <input
        ref={ref}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search…"
        className="flex-1 bg-transparent text-[13px] outline-none placeholder:text-foreground-faint"
        aria-label="Search dictionary"
      />
      {active ? (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="grid h-5 w-5 place-items-center rounded bg-background-tertiary text-foreground-muted hover:text-foreground"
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
      ) : (
        <kbd className="rounded border border-border bg-background-secondary px-1 py-px font-mono text-[10px] text-foreground-faint">
          /
        </kbd>
      )}
    </div>
  );
});

function EmptyState({
  query,
  onAddNew,
}: {
  query: string;
  onAddNew?: (query: string) => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <div className="grid h-[60px] w-[60px] place-items-center rounded-full bg-background-tertiary">
        <svg
          className="h-[26px] w-[26px] text-foreground-faint"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden
        >
          <circle
            cx="11"
            cy="11"
            r="6"
            stroke="currentColor"
            strokeWidth={1.6}
          />
          <path
            d="M16 16l4 4"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </svg>
      </div>
      <p className="text-[15px] font-semibold text-foreground">
        No words match &ldquo;{query}&rdquo;
      </p>
      <p className="max-w-[240px] text-[13px] text-foreground-muted">
        Add it to the active dataset or search across all datasets.
      </p>
      {onAddNew ? (
        <button
          type="button"
          onClick={() => onAddNew(query)}
          className="mt-1 rounded-md bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-primary-foreground hover:bg-primary-hover"
        >
          + Add &ldquo;{query}&rdquo; as new word
        </button>
      ) : null}
    </div>
  );
}

export function DictionaryList({
  entries,
  totalCount,
  appliedQuery,
  letter,
  selectedId,
  onSelect,
  setQuery,
  getCorrectionForWord,
  flagOnZeroConfidence = true,
  page,
  pageCount,
  pageSize,
  setPage,
  onAddNew,
  searchInputRef,
  checkedIds,
  onToggleCheck,
  crossRefIndex,
  onCreateGlossaryPolicy,
  hiddenCount = 0,
  onShowHidden,
}: DictionaryListProps) {
  // Local input value mirrors what the user is typing (immediate);
  // the hook applies the debounced setQuery to `filters.search`.
  const [input, setInput] = useState(appliedQuery);
  const [lastApplied, setLastApplied] = useState(appliedQuery);
  const localSearchRef = useRef<HTMLInputElement | null>(null);

  // Sync from upstream when the URL or filter clears externally
  // (e.g., Esc handler in the workbench). Compute-during-render per
  // the React 19 idiom — avoids `setState` inside `useEffect`.
  if (appliedQuery !== lastApplied) {
    setLastApplied(appliedQuery);
    setInput(appliedQuery);
  }

  const handleChange = useCallback(
    (v: string) => {
      setInput(v);
      setQuery(v);
    },
    [setQuery]
  );

  const handleClear = useCallback(() => {
    setInput("");
    setQuery("");
  }, [setQuery]);

  const isQueryActive = input.length > 0;
  const isEmpty = entries.length === 0;
  const showAddCta = isEmpty && isQueryActive;

  const handleRefAssign = useCallback(
    (el: HTMLInputElement | null) => {
      localSearchRef.current = el;
      if (searchInputRef) {
        // Forward to external ref for `/` shortcut focusing.
        searchInputRef.current = el;
      }
    },
    [searchInputRef]
  );

  const pagedFrom = page * pageSize;
  const bulkMode = checkedIds.size > 0;

  return (
    <div className="flex h-full flex-col">
      {/* Search zone */}
      <div className="border-b border-border px-4 py-[14px]">
        <SearchInput
          ref={handleRefAssign}
          value={input}
          onChange={handleChange}
          active={isQueryActive}
          onClear={handleClear}
        />
        <div
          className="mt-2 flex items-center justify-between text-[11.5px] text-foreground-muted"
          aria-live="polite"
        >
          {isQueryActive ? (
            <span>
              {totalCount.toLocaleString()} result
              {totalCount === 1 ? "" : "s"} for{" "}
              <span className="font-semibold text-foreground">
                &ldquo;{appliedQuery}&rdquo;
              </span>
            </span>
          ) : (
            <>
              <span>
                <span className="font-mono">
                  {entries.length.toLocaleString()}
                </span>{" "}
                of{" "}
                <span className="font-mono">{totalCount.toLocaleString()}</span>
                {letter ? (
                  <>
                    {" "}
                    ·{" "}
                    <span className="font-semibold">
                      {letter.toUpperCase()}
                    </span>
                  </>
                ) : null}
              </span>
              <span className="rounded-full border border-border px-2 py-px font-mono text-[10.5px] text-foreground-faint">
                A–Z
              </span>
            </>
          )}
        </div>

        {/* Spec 065 FR-001 — reveal affordance. Only rendered while the hide is
            actually suppressing rows, so it disappears once "Needs review" is on
            and never appears on a user collection.

            T-07 asked for this inside the count row's `aria-live` region, but
            that row is a `justify-between` flex line — a third child would lay
            out horizontally and break it. So the notice gets its own live
            region, which must stay mounted even when empty: a live region
            inserted at the same moment as its content is not reliably
            announced. The wrapper is always rendered; the notice appears
            inside it. */}
        <div aria-live="polite">
          {hiddenCount > 0 && onShowHidden ? (
            <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-foreground-muted">
              <span
                className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-warning"
                aria-hidden
              />
              <span>
                <span className="font-mono">
                  {hiddenCount.toLocaleString()}
                </span>{" "}
                need review · hidden
              </span>
              <button
                type="button"
                onClick={onShowHidden}
                className="rounded font-semibold text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                Show
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* FR-001 list-header legend (spec 049 T-09) — visible whenever the
          cross-ref index has loaded. Subtle by design; consumers learn the
          G badge meaning by adjacency. */}
      {crossRefIndex ? (
        <div
          className="flex items-center gap-1.5 border-b border-border bg-background-secondary px-4 py-1.5 text-[10.5px] tracking-[0.04em] text-foreground-faint"
          aria-label="Legend"
        >
          <XRefBadge variant="g" title="Glossary link" />
          <span>glossary link</span>
        </div>
      ) : null}

      {/* Rows */}
      <div className="flex-1 overflow-y-auto">
        {isEmpty ? (
          showAddCta ? (
            <EmptyState query={input} onAddNew={onAddNew} />
          ) : (
            <div className="flex h-full items-center justify-center px-6 text-center text-[13px] text-foreground-muted">
              No entries
            </div>
          )
        ) : (
          entries.map((entry) => {
            const correction = getCorrectionForWord(entry.headword);
            const hasUserFlag = (correction?.flags?.length ?? 0) > 0;
            const hasVirtualFlag =
              flagOnZeroConfidence && isUnverifiedEntry(entry, correction);
            // Per-row glossary match (spec 049 T-09 / FR-001).
            // Risk 2: lookup uses correction-overridden English, never raw
            // `entry.definitions[0].gloss` — this expression IS the
            // `effectiveEnglish` mirror of the EntryDetail logic.
            const effectiveEnglish =
              correction?.corrections.english ??
              entry.definitions[0]?.gloss ??
              "";
            const glossaryMatch =
              crossRefIndex && effectiveEnglish.trim() !== ""
                ? glossaryForEntry(crossRefIndex, effectiveEnglish)
                : null;
            return (
              <DictionaryListRow
                key={entry.uid}
                entry={entry}
                selected={selectedId === entry.uid}
                checked={checkedIds.has(entry.uid)}
                bulkMode={bulkMode}
                hasFlag={hasUserFlag || hasVirtualFlag}
                onSelect={() => onSelect(entry.uid)}
                onToggleCheck={() => onToggleCheck(entry.uid)}
                glossaryMatch={glossaryMatch}
                onCreateGlossaryPolicy={
                  onCreateGlossaryPolicy
                    ? () => onCreateGlossaryPolicy(entry)
                    : undefined
                }
                hasEffectiveEnglish={effectiveEnglish.trim() !== ""}
              />
            );
          })
        )}
      </div>

      {/* Footer */}
      {pageCount > 1 ? (
        <div className="flex items-center justify-between border-t border-border bg-background-secondary px-[14px] py-2 text-[11.5px] text-foreground-muted">
          <span>
            Page <span className="font-mono">{page + 1}</span> of{" "}
            <span className="font-mono">{pageCount}</span>
            {!isQueryActive && entries.length > 0 ? (
              <span className="ml-2 text-foreground-faint">
                ({(pagedFrom + 1).toLocaleString()}–
                {(pagedFrom + entries.length).toLocaleString()})
              </span>
            ) : null}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage(Math.max(0, page - 1))}
              disabled={page === 0}
              aria-label="Previous page"
              className="grid h-[22px] w-6 place-items-center rounded border border-border bg-background text-foreground-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg
                className="h-3 w-3"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden
              >
                <path
                  d="M7.5 3l-3 3 3 3"
                  stroke="currentColor"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setPage(Math.min(pageCount - 1, page + 1))}
              disabled={page === pageCount - 1}
              aria-label="Next page"
              className="grid h-[22px] w-6 place-items-center rounded border border-border bg-background text-foreground-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg
                className="h-3 w-3"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden
              >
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
      ) : null}
    </div>
  );
}
