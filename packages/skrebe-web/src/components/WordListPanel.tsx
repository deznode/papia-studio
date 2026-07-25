"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import type { UserWord, WordCorrection } from "@/lib/storage/db";
import type { Dialect, DictEntry } from "@papia/text-core";
import { createDefaultRegistry } from "@papia/text-core";
import { POS_LABELS } from "@/lib/dictionary-constants";
import { PanelSplitButton } from "@/components/PanelSplitButton";

type PanelTab = "my-words" | "browse";

interface WordListPanelProps {
  words: UserWord[];
  corrections?: WordCorrection[];
  isExpanded: boolean;
  onToggleExpanded: () => void;
  onAdd: () => void;
  onEdit: (word: UserWord) => void;
  onDelete: (wordId: string) => void;
  onImport: () => void;
  onExport: () => void;
  isImporting?: boolean;
  /** When true, hides panel chrome (header) for use inside a BottomSheet */
  embedded?: boolean;
  /** Option C: show the split affordance in the header (left of Add/close). */
  canSplit?: boolean;
  /** Option C: a secondary (panel or chooser) is currently open → active state. */
  isSplitOpen?: boolean;
  /** Option C: toggle the secondary slot (open chooser / close secondary). */
  onToggleSplit?: () => void;
}

const DIALECT_STYLES: Record<
  Dialect,
  { bg: string; text: string; label: string }
> = {
  badiu: { bg: "bg-warning/10", text: "text-warning", label: "Badiu" },
  sanpajudu: { bg: "bg-primary/10", text: "text-primary", label: "Sanpajudu" },
  common: {
    bg: "bg-foreground-faint/10",
    text: "text-foreground-muted",
    label: "Common",
  },
};

const registry = createDefaultRegistry();

export function WordListPanel({
  words,
  corrections = [],
  isExpanded,
  onToggleExpanded,
  onAdd,
  onEdit,
  onDelete,
  onImport,
  onExport,
  isImporting = false,
  embedded = false,
  canSplit,
  isSplitOpen,
  onToggleSplit,
}: WordListPanelProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<PanelTab>("my-words");
  const [searchQuery, setSearchQuery] = useState("");

  // Filter words by search query (My Words tab)
  const filteredWords = searchQuery
    ? words.filter(
        (w) =>
          w.word.toLowerCase().includes(searchQuery.toLowerCase()) ||
          w.english?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : words;

  // Browse tab: dictionary entries from registry
  const browseEntries = useMemo(() => {
    if (activeTab !== "browse") return [];
    if (searchQuery) {
      return registry.search(searchQuery, { limit: 50 });
    }
    const provider = registry.getProvider("peace-corps");
    return provider ? provider.listEntries(0, 50) : [];
  }, [activeTab, searchQuery]);

  // Build correction lookup for browse tab
  const correctionSet = useMemo(() => {
    const set = new Set<string>();
    for (const c of corrections) {
      set.add(c.originalWord.toLowerCase());
    }
    return set;
  }, [corrections]);

  const Wrapper = embedded ? "div" : "aside";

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
      {/* Header — hidden when embedded (BottomSheet provides title + actions) */}
      {!embedded && (
        <div className="flex h-9 shrink-0 items-center justify-between border-b border-border px-4">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-wider text-foreground-faint uppercase">
              Dictionary
            </span>
            {words.length > 0 && (
              <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-foreground-faint/15 px-1 text-[10px] font-bold text-foreground-muted">
                {words.length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {canSplit && onToggleSplit && (
              <PanelSplitButton
                isActive={!!isSplitOpen}
                onClick={onToggleSplit}
              />
            )}
            <button
              onClick={onAdd}
              className="rounded p-1 text-foreground-muted transition-colors hover:bg-background-secondary hover:text-foreground"
              title="Add word (Cmd+K)"
              aria-label="Add word"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v16m8-8H4"
                />
              </svg>
            </button>
            <button
              onClick={onToggleExpanded}
              className="rounded p-1 text-foreground-muted transition-colors hover:bg-background-secondary hover:text-foreground"
              title="Collapse panel"
              aria-label="Collapse panel"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Tab Toggle */}
      <div className="flex shrink-0 border-b border-border">
        <button
          onClick={() => setActiveTab("my-words")}
          className={`flex-1 py-1.5 text-[10px] font-bold tracking-wider uppercase transition-colors ${
            activeTab === "my-words"
              ? "border-b-2 border-primary text-foreground"
              : "text-foreground-faint hover:text-foreground-muted"
          }`}
        >
          My Words
        </button>
        <button
          onClick={() => setActiveTab("browse")}
          className={`flex-1 py-1.5 text-[10px] font-bold tracking-wider uppercase transition-colors ${
            activeTab === "browse"
              ? "border-b-2 border-primary text-foreground"
              : "text-foreground-faint hover:text-foreground-muted"
          }`}
        >
          Browse
        </button>
      </div>

      {/* Search */}
      <div className="border-b border-border px-4 py-2">
        <input
          type="text"
          placeholder={
            activeTab === "my-words" ? "Search words…" : "Search dictionary…"
          }
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded border border-border bg-background-secondary px-2 py-1.5 text-[11px] placeholder:text-foreground-faint focus:ring-1 focus:ring-ring focus:outline-none"
        />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === "my-words" ? (
          /* My Words Tab */
          words.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-background-tertiary">
                <svg
                  className="h-5 w-5 text-foreground-muted"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129"
                  />
                </svg>
              </div>
              <p className="text-sm font-medium text-foreground-muted">
                No custom words
              </p>
              <p className="mt-1 mb-4 text-[11px] text-foreground-faint">
                Add words to extend the dictionary
              </p>
              <button
                onClick={onAdd}
                className="rounded-md bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover"
              >
                Add First Word
              </button>
            </div>
          ) : filteredWords.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-8 text-center">
              <p className="text-[11px] text-foreground-muted">
                No words match &quot;{searchQuery}&quot;
              </p>
            </div>
          ) : (
            filteredWords.map((word) => (
              <WordRow
                key={word.id}
                word={word}
                onEdit={() => onEdit(word)}
                onDelete={() => onDelete(word.id)}
              />
            ))
          )
        ) : /* Browse Tab */
        browseEntries.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-8 text-center">
            <p className="text-[11px] text-foreground-muted">
              {searchQuery
                ? `No entries match "${searchQuery}"`
                : "No entries available"}
            </p>
          </div>
        ) : (
          browseEntries.map((entry) => (
            <BrowseRow
              key={`${entry.sourceId}-${entry.headword}`}
              entry={entry}
              hasCorrection={correctionSet.has(entry.headword.toLowerCase())}
              onClick={() =>
                router.push(
                  `/dictionary?word=${encodeURIComponent(entry.headword)}`
                )
              }
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="flex h-10 shrink-0 items-center justify-between border-t border-border bg-background-secondary/50 px-4">
        <span className="text-[10px] font-medium text-foreground-faint">
          {activeTab === "my-words"
            ? filteredWords.length !== words.length
              ? `${filteredWords.length} of ${words.length}`
              : `${words.length} word${words.length !== 1 ? "s" : ""}`
            : `${browseEntries.length} entries`}
        </span>
        {activeTab === "my-words" && (
          <div className="flex items-center gap-2">
            <button
              onClick={onImport}
              disabled={isImporting}
              className="text-[10px] font-medium text-foreground-faint transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              title="Import dictionary"
            >
              {isImporting ? "Importing…" : "Import"}
            </button>
            <span className="text-foreground-faint">|</span>
            <button
              onClick={onExport}
              className="text-[10px] font-medium text-foreground-faint transition-colors hover:text-foreground"
              title="Export dictionary"
            >
              Export
            </button>
          </div>
        )}
      </div>
    </Wrapper>
  );
}

function WordRow({
  word,
  onEdit,
  onDelete,
}: {
  word: UserWord;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const dialectStyle = word.dialect
    ? DIALECT_STYLES[word.dialect]
    : DIALECT_STYLES.common;

  return (
    <div
      className="group cursor-pointer border-b border-border px-4 py-2.5 transition-colors hover:bg-background-secondary"
      onClick={onEdit}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-[12px] font-bold text-foreground">
              {word.word}
            </span>
            {word.pos && (
              <span className="rounded bg-background-tertiary px-1.5 py-0.5 text-[9px] font-bold text-foreground-muted">
                {POS_LABELS[word.pos] ?? word.pos}
              </span>
            )}
            <span
              className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${dialectStyle.bg} ${dialectStyle.text}`}
            >
              {dialectStyle.label}
            </span>
          </div>
          {word.english && (
            <p className="mt-1 truncate text-[11px] text-foreground-muted">
              {word.english}
            </p>
          )}
          {word.notes && (
            <p className="mt-0.5 truncate text-[10px] text-foreground-faint italic">
              {word.notes}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="rounded p-1 text-foreground-muted transition-colors hover:bg-background-tertiary hover:text-foreground"
            title="Edit word"
            aria-label="Edit word"
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
              />
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="rounded p-1 text-foreground-muted transition-colors hover:bg-destructive/10 hover:text-destructive"
            title="Delete word"
            aria-label="Delete word"
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

/** Map DialectTag to DIALECT_STYLES key */
function dialectTagToStyle(tag: string): {
  bg: string;
  text: string;
  label: string;
} {
  switch (tag) {
    case "santiago":
      return DIALECT_STYLES.badiu;
    case "sao-vicente":
      return DIALECT_STYLES.sanpajudu;
    default:
      return DIALECT_STYLES.common;
  }
}

/** Read-only row for the Browse tab */
function BrowseRow({
  entry,
  hasCorrection,
  onClick,
}: {
  entry: DictEntry;
  hasCorrection: boolean;
  onClick: () => void;
}) {
  const posLabel = entry.pos ? (POS_LABELS[entry.pos] ?? entry.pos) : null;
  const dialectTag = entry.dialects[0] ?? "common";
  const dialectStyle = dialectTagToStyle(dialectTag);
  const definition = entry.definitions[0];

  return (
    <div
      className="cursor-pointer border-b border-border px-4 py-2.5 transition-colors hover:bg-background-secondary"
      onClick={onClick}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate text-[12px] font-bold text-foreground">
            {entry.headword}
          </span>
          {posLabel && (
            <span className="rounded bg-background-tertiary px-1.5 py-0.5 text-[9px] font-bold text-foreground-muted">
              {posLabel}
            </span>
          )}
          <span
            className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${dialectStyle.bg} ${dialectStyle.text}`}
          >
            {dialectStyle.label}
          </span>
          <span className="rounded bg-success/10 px-1.5 py-0.5 text-[9px] font-bold text-success">
            {entry.sourceId === "peace-corps" ? "PC" : entry.sourceId}
          </span>
          {hasCorrection && (
            <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold text-primary">
              Edited
            </span>
          )}
        </div>
        {definition && (
          <p className="mt-1 truncate text-[11px] text-foreground-muted">
            {definition.gloss}
          </p>
        )}
      </div>
    </div>
  );
}
