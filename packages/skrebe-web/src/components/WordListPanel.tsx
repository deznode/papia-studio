"use client";

import { useState, useMemo } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import type { UserWord, WordCorrection } from "@/lib/storage/db";
import type { Dialect, DictEntry } from "@papia/text-core";
import { createDefaultRegistry } from "@papia/text-core";
import { BookOpen, Plus } from "lucide-react";
import { useDictionaryLabels } from "@/hooks/useDictionaryLabels";
import {
  PanelCloseButton,
  PanelHeader,
  PanelIconButton,
} from "@/components/ui/PanelHeader";
import { PanelFooter } from "@/components/ui/PanelFooter";
import { PanelSplitButton } from "@/components/PanelSplitButton";
import { isUnverifiedEntry } from "@/lib/dictionary/visibility";

type PanelTab = "my-words" | "browse";

/** Rows rendered in the Browse tab. */
const BROWSE_LIMIT = 50;
/**
 * Over-fetch factor for the spec 065 FR-001 hide. ~24% of the Peace Corps
 * dataset is unverified, so 4× leaves ample headroom to still fill a page
 * after filtering.
 */
const OVERFETCH = 4;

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

/**
 * Badge colours only. The label resolves from `wordListPanel.dialects.<key>`:
 * `Badiu` / `Sanpajudu` are proper nouns that resolve to themselves, `common`
 * is copy. A label held here would be a module-scope English string.
 */
const DIALECT_STYLES: Record<Dialect, { bg: string; text: string }> = {
  badiu: { bg: "bg-warning/10", text: "text-warning" },
  sanpajudu: { bg: "bg-primary/10", text: "text-primary" },
  common: { bg: "bg-foreground-faint/10", text: "text-foreground-muted" },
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
  const tPanels = useTranslations("panels");
  const t = useTranslations("wordListPanel");
  const tCommon = useTranslations("common");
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

  // Build correction lookup for browse tab
  const correctionMap = useMemo(() => {
    const map = new Map<string, WordCorrection>();
    for (const c of corrections) {
      map.set(c.originalWord.toLowerCase(), c);
    }
    return map;
  }, [corrections]);

  // Browse tab: dictionary entries from registry.
  //
  // Spec 065 FR-001 — the same unverified-entry hide as `/dictionary`. This
  // panel browses Peace Corps, whose 755 `confidence: 0` rows carry wrong
  // glosses; leaking them here would undo the gate on the surface a translator
  // actually works in. Both branches over-fetch and then slice, because
  // filtering a page of 50 after the fact would return fewer than a page.
  const browseEntries = useMemo(() => {
    if (activeTab !== "browse") return [];
    const raw = searchQuery
      ? registry.search(searchQuery, { limit: BROWSE_LIMIT * OVERFETCH })
      : (registry
          .getProvider("peace-corps")
          ?.listEntries(0, BROWSE_LIMIT * OVERFETCH) ?? []);
    return raw
      .filter(
        (e) =>
          !isUnverifiedEntry(e, correctionMap.get(e.headword.toLowerCase()))
      )
      .slice(0, BROWSE_LIMIT);
  }, [activeTab, searchQuery, correctionMap]);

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
        <PanelHeader title={tPanels("wordlist")} count={words.length}>
          {canSplit && onToggleSplit && (
            <PanelSplitButton
              isActive={!!isSplitOpen}
              onClick={onToggleSplit}
            />
          )}
          <PanelIconButton onClick={onAdd} label={t("addWord")}>
            <Plus className="h-4 w-4" aria-hidden="true" />
          </PanelIconButton>
          <PanelCloseButton
            onClick={onToggleExpanded}
            label={tPanels("collapse", { panel: tPanels("wordlist") })}
          />
        </PanelHeader>
      )}

      {/* Tab Toggle */}
      <div className="flex shrink-0 border-b border-border">
        <button
          onClick={() => setActiveTab("my-words")}
          className={`flex-1 py-2 text-[10px] font-bold tracking-wider uppercase transition-colors ${
            activeTab === "my-words"
              ? "border-b-2 border-primary text-foreground"
              : "text-foreground-faint hover:text-foreground-muted"
          }`}
        >
          {t("tabMyWords")}
        </button>
        <button
          onClick={() => setActiveTab("browse")}
          className={`flex-1 py-2 text-[10px] font-bold tracking-wider uppercase transition-colors ${
            activeTab === "browse"
              ? "border-b-2 border-primary text-foreground"
              : "text-foreground-faint hover:text-foreground-muted"
          }`}
        >
          {t("tabBrowse")}
        </button>
      </div>

      {/* Search */}
      <div className="border-b border-border px-4 py-2.5">
        <input
          type="text"
          placeholder={
            activeTab === "my-words"
              ? t("searchMyWords")
              : t("searchDictionary")
          }
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-md border border-border bg-background-tertiary px-3 py-1.5 text-[12px] text-foreground placeholder:text-foreground-faint focus:border-primary focus:outline-none"
        />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === "my-words" ? (
          /* My Words Tab */
          filteredWords.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-background-tertiary">
                {/* Same glyph the activity strip uses for this panel. */}
                <BookOpen
                  className="h-5 w-5 text-foreground-muted"
                  aria-hidden="true"
                />
              </div>
              <p className="text-sm font-medium text-foreground-muted">
                {searchQuery ? t("emptyNoMatch") : t("emptyNone")}
              </p>
              <p className="mt-1 mb-4 text-[11px] text-foreground-faint">
                {searchQuery ? t("emptyNoMatchHint") : t("emptyNoneHint")}
              </p>
              {!searchQuery && (
                <button
                  onClick={onAdd}
                  className="rounded-md bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover"
                >
                  {t("addFirst")}
                </button>
              )}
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
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <p className="text-sm font-medium text-foreground-muted">
              {t("browseEmpty")}
            </p>
            <p className="mt-1 text-[11px] text-foreground-faint">
              {t("browseEmptyHint")}
            </p>
          </div>
        ) : (
          browseEntries.map((entry) => (
            <BrowseRow
              key={`${entry.sourceId}-${entry.headword}`}
              entry={entry}
              hasCorrection={correctionMap.has(entry.headword.toLowerCase())}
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
      <PanelFooter
        label={
          activeTab === "my-words"
            ? filteredWords.length !== words.length
              ? t("footerFiltered", {
                  filtered: filteredWords.length,
                  total: words.length,
                })
              : t("wordCount", { count: words.length })
            : t("entryCount", { count: browseEntries.length })
        }
      >
        {activeTab === "my-words" && (
          <div className="flex items-center gap-2">
            <button
              onClick={onImport}
              disabled={isImporting}
              className="text-[10.5px] font-medium text-foreground-faint transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              title={t("importTitle")}
            >
              {isImporting ? tCommon("importing") : tCommon("import")}
            </button>
            <span className="text-foreground-faint">|</span>
            <button
              onClick={onExport}
              className="text-[10.5px] font-medium text-foreground-faint transition-colors hover:text-foreground"
              title={t("exportTitle")}
            >
              {tCommon("export")}
            </button>
          </div>
        )}
      </PanelFooter>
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
  const t = useTranslations("wordListPanel");
  const dictLabels = useDictionaryLabels();
  const dialect = word.dialect ?? "common";
  const dialectStyle = DIALECT_STYLES[dialect];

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
                {dictLabels.posAbbr(word.pos)}
              </span>
            )}
            <span
              className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${dialectStyle.bg} ${dialectStyle.text}`}
            >
              {t(`dialects.${dialect}`)}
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
            title={t("editWord")}
            aria-label={t("editWord")}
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
            title={t("deleteWord")}
            aria-label={t("deleteWord")}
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

/** Map a dictionary DialectTag onto the panel's dialect keys */
function dialectFromTag(tag: string): Dialect {
  switch (tag) {
    case "santiago":
      return "badiu";
    case "sao-vicente":
      return "sanpajudu";
    default:
      return "common";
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
  const t = useTranslations("wordListPanel");
  const dictLabels = useDictionaryLabels();
  const posLabel = entry.pos ? dictLabels.posAbbr(entry.pos) : null;
  const dialect = dialectFromTag(entry.dialects[0] ?? "common");
  const dialectStyle = DIALECT_STYLES[dialect];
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
            {t(`dialects.${dialect}`)}
          </span>
          <span className="rounded bg-success/10 px-1.5 py-0.5 text-[9px] font-bold text-success">
            {entry.sourceId === "peace-corps" ? "PC" : entry.sourceId}
          </span>
          {hasCorrection && (
            <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold text-primary">
              {t("edited")}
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
