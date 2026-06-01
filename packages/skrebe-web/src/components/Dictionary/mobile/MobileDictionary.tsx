"use client";

import { useCallback, useState } from "react";
import type {
  Dialect,
  DictEntry,
  DictMeta,
  PartOfSpeech,
} from "@papia/text-core";
import type { WordCorrection } from "@/lib/storage/db";
import { db, DEFAULT_COLLECTION_ID } from "@/lib/storage/db";
import { nanoid } from "nanoid";
import { WordCorrectionService } from "@/lib/storage/word-corrections";
import type {
  DictionaryFacets,
  DictionaryFilters,
  DictionaryProgress,
  FlagFilter,
} from "@/hooks/useDictionaryEntries";
import { MobileList } from "./MobileList";
import { MobileDetail } from "./MobileDetail";
import { MobileFiltersSheet } from "./MobileFiltersSheet";
import { SuggestFixSheet } from "./SuggestFixSheet";

/**
 * Mobile companion route stack.
 *
 * Internal state machine:
 *   - `route`: which screen is showing (`list` | `detail`)
 *   - `filtersOpen`: bottom-sheet visibility
 *   - `fixMode`: SuggestFixSheet visibility (`null` closed; `{ mode: 'empty' }`
 *     opened from FAB; `{ mode: 'edit', entry }` opened from detail CTA)
 *
 * Container-level iOS-leaning neutrals are applied via inline className
 * arbitrary values (#F5F5F7 bg, #FFFFFF cards, etc.) per FR-011 — brand
 * tokens stay unchanged for accents.
 */
export interface MobileDictionaryProps {
  entries: DictEntry[];
  totalCount: number;
  providers: DictMeta[];
  /** Bundled subset of `providers` — passed through to the filters sheet. */
  bundledProviders: DictMeta[];
  /** Collection subset of `providers` — passed through to the filters sheet. */
  collectionProviders: DictMeta[];
  activeProvider: string;
  setActiveProvider: (id: string) => void;
  filters: DictionaryFilters;
  setFilters: (filters: DictionaryFilters) => void;
  flagFilter: FlagFilter;
  setFlagFilter: (filter: FlagFilter) => void;
  facets: DictionaryFacets;
  selectedEntry: DictEntry | null;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  setQuery: (q: string) => void;
  getCorrectionForWord: (word: string) => WordCorrection | undefined;
  page: number;
  pageCount: number;
  setPage: (n: number) => void;
  progress: DictionaryProgress;
  /** Opens the New-collection modal — passed to the mobile filters sheet. */
  onCreateCollection?: () => void;
  /** Opens the Import-collection dialog — passed to the mobile filters sheet. */
  onImportCollection?: () => void;
  /**
   * Currently enabled translation-context collection IDs (spec-049 FR-005).
   * Forwarded to MobileFiltersSheet so the per-row MiniToggle mirrors the
   * desktop sidebar state via a single source of truth.
   */
  enabledTranslationContextIds?: string[];
  /** Fires when the user taps the per-collection translation-context switch. */
  onToggleTranslationContext?: (collectionId: string) => void;
}

export interface SuggestFixPayload {
  word: string;
  english: string;
  pos: string;
  reason: "wrong-gloss" | "ocr-error" | "wrong-pos" | "other";
  note: string;
}

type Route = "list" | "detail";
type FixState = null | { mode: "empty" } | { mode: "edit"; entry: DictEntry };

export function MobileDictionary(props: MobileDictionaryProps) {
  const { activeProvider, setSelectedId, selectedEntry, getCorrectionForWord } =
    props;

  const [route, setRoute] = useState<Route>("list");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [fixState, setFixState] = useState<FixState>(null);

  const handleSelectEntry = useCallback(
    (uid: string) => {
      setSelectedId(uid);
      setRoute("detail");
    },
    [setSelectedId]
  );

  const handleBackToList = useCallback(() => {
    setRoute("list");
  }, []);

  const handleOpenFilters = useCallback(() => {
    setFiltersOpen(true);
  }, []);

  const handleCloseFilters = useCallback(() => {
    setFiltersOpen(false);
  }, []);

  const handleOpenFixFromFab = useCallback(() => {
    setFixState({ mode: "empty" });
  }, []);

  const handleOpenFixFromDetail = useCallback(() => {
    if (!selectedEntry) return;
    setFixState({ mode: "edit", entry: selectedEntry });
  }, [selectedEntry]);

  const handleCloseFix = useCallback(() => {
    setFixState(null);
  }, []);

  const handleSubmitFix = useCallback(
    async (payload: SuggestFixPayload) => {
      if (fixState?.mode === "edit") {
        // Existing entry → write WordCorrection.
        const entry = fixState.entry;
        const existing = await WordCorrectionService.getByWord(
          activeProvider,
          entry.headword
        );
        const noteParts: string[] = [];
        if (payload.reason) noteParts.push(`reason:${payload.reason}`);
        if (payload.note) noteParts.push(payload.note);
        const noteText = noteParts.join(" — ");
        const corrections = {
          ...(payload.word && payload.word !== entry.headword
            ? { word: payload.word }
            : {}),
          ...(payload.english && payload.english !== entry.definitions[0]?.gloss
            ? { english: payload.english }
            : {}),
          ...(payload.pos && payload.pos !== entry.pos
            ? { pos: payload.pos as PartOfSpeech }
            : {}),
        };
        if (existing) {
          // Merge with prior corrections — `corrections` here is built from
          // only the fields that differ from the live entry, so a naked
          // replace would silently drop unchanged prior overrides.
          await WordCorrectionService.update(existing.id, {
            corrections: { ...existing.corrections, ...corrections },
            notes: noteText || undefined,
          });
        } else {
          await WordCorrectionService.create({
            sourceId: activeProvider,
            originalWord: entry.headword,
            corrections,
            flags: [],
            notes: noteText || undefined,
          });
        }
      } else {
        // FAB → write to the default user collection with needs-review.
        // Spec 048 transition: T-23 (W5) will swap in the picker.
        await db.collectionEntries.add({
          id: nanoid(),
          collectionId: DEFAULT_COLLECTION_ID,
          word: payload.word,
          english: payload.english,
          pos: (payload.pos || undefined) as PartOfSpeech | undefined,
          dialect: "common" as Dialect,
          createdAt: Date.now(),
          flags: ["needs-review"],
        });
      }
      setFixState(null);
    },
    [activeProvider, fixState]
  );

  const selectedCorrection =
    selectedEntry !== null
      ? getCorrectionForWord(selectedEntry.headword)
      : undefined;

  return (
    <div className="flex h-full flex-1 flex-col bg-[#F5F5F7] text-[#1C1C1E]">
      {route === "list" ? (
        <MobileList
          entries={props.entries}
          totalCount={props.totalCount}
          providers={props.providers}
          activeProvider={props.activeProvider}
          filters={props.filters}
          setFilters={props.setFilters}
          flagFilter={props.flagFilter}
          facets={props.facets}
          setQuery={props.setQuery}
          getCorrectionForWord={props.getCorrectionForWord}
          page={props.page}
          pageCount={props.pageCount}
          setPage={props.setPage}
          progress={props.progress}
          onOpenFilters={handleOpenFilters}
          onSelectEntry={handleSelectEntry}
          onOpenFab={handleOpenFixFromFab}
        />
      ) : (
        <MobileDetail
          entry={selectedEntry}
          correction={selectedCorrection}
          providers={props.providers}
          activeProvider={props.activeProvider}
          onBack={handleBackToList}
          onSuggestFix={handleOpenFixFromDetail}
        />
      )}

      <MobileFiltersSheet
        open={filtersOpen}
        onClose={handleCloseFilters}
        bundledProviders={props.bundledProviders}
        collectionProviders={props.collectionProviders}
        activeProvider={props.activeProvider}
        setActiveProvider={props.setActiveProvider}
        filters={props.filters}
        setFilters={props.setFilters}
        flagFilter={props.flagFilter}
        setFlagFilter={props.setFlagFilter}
        facets={props.facets}
        liveCount={props.totalCount}
        onCreateCollection={props.onCreateCollection}
        onImportCollection={props.onImportCollection}
        enabledTranslationContextIds={props.enabledTranslationContextIds}
        onToggleTranslationContext={props.onToggleTranslationContext}
      />

      <SuggestFixSheet
        open={fixState !== null}
        mode={fixState?.mode ?? "empty"}
        entry={fixState?.mode === "edit" ? fixState.entry : null}
        onClose={handleCloseFix}
        onSubmit={handleSubmitFix}
      />
    </div>
  );
}
