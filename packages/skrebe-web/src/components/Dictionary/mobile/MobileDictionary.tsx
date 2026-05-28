"use client";

import { useCallback, useState } from "react";
import type {
  Dialect,
  DictEntry,
  DictMeta,
  PartOfSpeech,
} from "@papia/text-core";
import type { WordCorrection } from "@/lib/storage/db";
import { db } from "@/lib/storage/db";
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
    (headword: string) => {
      setSelectedId(headword);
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
        // FAB → write UserWord with needs-review.
        await db.userWords.add({
          id: crypto.randomUUID(),
          word: payload.word,
          english: payload.english,
          pos: (payload.pos || undefined) as PartOfSpeech | undefined,
          dialect: "common" as Dialect,
          createdAt: new Date().toISOString(),
          source: "user",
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
        providers={props.providers}
        activeProvider={props.activeProvider}
        setActiveProvider={props.setActiveProvider}
        filters={props.filters}
        setFilters={props.setFilters}
        flagFilter={props.flagFilter}
        setFlagFilter={props.setFlagFilter}
        facets={props.facets}
        liveCount={props.totalCount}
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
