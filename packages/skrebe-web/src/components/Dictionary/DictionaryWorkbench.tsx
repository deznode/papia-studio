"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Dialect, PartOfSpeech } from "@papia/text-core";
import { AppHeader } from "@/components/AppHeader";
import { DictionaryIcon } from "@/components/icons/DictionaryIcon";
import { useDictionaryEntries } from "@/hooks/useDictionaryEntries";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useWorkbenchShortcuts } from "@/hooks/useWorkbenchShortcuts";
import { WorkbenchShell } from "@/components/workbench/WorkbenchShell";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { WordCorrectionService } from "@/lib/storage/word-corrections";
import { db } from "@/lib/storage/db";
import type {
  CorrectionFields,
  CorrectionFlag,
  WordCorrection,
} from "@/lib/storage/db";
import { BulkToolbar, WorkbenchToolbar } from "./WorkbenchToolbar";
import { BulkPane } from "./BulkPane";
import { DictionarySidebar } from "./DictionarySidebar";
import { DictionaryList } from "./DictionaryList";
import { EntryDetail, type EntryDetailSavePayload } from "./EntryDetail";
import {
  AddWordModal,
  type AddWordModalHandle,
  type AddWordSubmission,
} from "./AddWordModal";
import type { EntryDetailHandle } from "./EntryDetail";
import { MobileDictionary } from "./mobile/MobileDictionary";

/** Datasets eligible as Move-to targets (PC ↔ Community only in v1). */
const MOVE_TARGETS = ["peace-corps", "community"];

export function DictionaryWorkbench() {
  const isMobile = useIsMobile();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const addWordModalRef = useRef<AddWordModalHandle | null>(null);
  const entryDetailRef = useRef<EntryDetailHandle | null>(null);
  const addWordModalOpen = pathname === "/dictionary/new";
  const addWordPrefill = searchParams?.get("prefill") ?? "";

  const {
    entries,
    totalCount,
    page,
    pageCount,
    pageSize,
    setPage,
    filters,
    setFilters,
    providers,
    activeProvider,
    setActiveProvider,
    corrections,
    getCorrectionForWord,
    selectedId,
    setSelectedId,
    checkedIds,
    toggleChecked,
    clearChecked,
    flagFilter,
    setFlagFilter,
    progress,
    facets,
    selectedEntry,
    selectedIndex,
    checkedEntries,
    nextEntry,
    prevEntry,
    setQuery,
  } = useDictionaryEntries();

  const [confirmDelete, setConfirmDelete] = useState(false);

  const selectedCorrection = selectedEntry
    ? getCorrectionForWord(selectedEntry.headword)
    : undefined;

  const bulkMode = checkedIds.size > 0;

  const handleSave = useCallback(
    async (payload: EntryDetailSavePayload) => {
      if (!selectedEntry) return;
      const correctionFields: CorrectionFields = {};
      if (payload.word !== undefined) correctionFields.word = payload.word;
      if (payload.english !== undefined)
        correctionFields.english = payload.english;
      if (payload.pos !== undefined)
        correctionFields.pos = payload.pos as PartOfSpeech;
      if (payload.dialect !== undefined)
        correctionFields.dialect = payload.dialect as Dialect;

      const flags = payload.flags as CorrectionFlag[];
      // `selectedEntry.headword` is correction-overlaid (rename), so use the
      // pre-correction `originalWord` for the compound-key lookup. Without
      // this, re-saving a renamed entry misses the existing row and creates
      // a duplicate keyed to the new word.
      const originalWord =
        selectedCorrection?.originalWord ?? selectedEntry.headword;

      const existing = await WordCorrectionService.getByWord(
        activeProvider,
        originalWord
      );
      if (existing) {
        // Merge with prior corrections — payload only carries fields the user
        // actually changed (e.g. editing only flags/notes sends no
        // word/english/pos), so a naked replace would silently drop existing
        // headword/gloss overrides from IndexedDB.
        await WordCorrectionService.update(existing.id, {
          corrections: { ...existing.corrections, ...correctionFields },
          flags,
          notes: payload.notes,
        });
      } else {
        await WordCorrectionService.create({
          sourceId: activeProvider,
          originalWord,
          corrections: correctionFields,
          flags,
          notes: payload.notes,
        });
      }
    },
    [activeProvider, selectedEntry, selectedCorrection]
  );

  const handleMarkResolved = useCallback(async () => {
    // Single-entry counterpart to `handleBulkMarkResolved`: writes
    // `reviewedAt` + clears flags so the ADR-0011 virtual `confidence === 0
    // → needs-review` predicate stays suppressed across reload. EntryDetail's
    // "Mark resolved →" button calls this directly — the previous local-only
    // `clearFlags()` was a no-op after the next `useLiveQuery` emit (regressed
    // W5d on the single-entry path).
    if (!selectedEntry) return;
    const originalWord =
      selectedCorrection?.originalWord ?? selectedEntry.headword;
    const now = new Date().toISOString();
    const existing = await WordCorrectionService.getByWord(
      activeProvider,
      originalWord
    );
    if (existing) {
      await WordCorrectionService.update(existing.id, {
        flags: [],
        reviewedAt: now,
      });
    } else {
      await WordCorrectionService.create({
        sourceId: activeProvider,
        originalWord,
        corrections: {},
        flags: [],
        reviewedAt: now,
      });
    }
  }, [activeProvider, selectedEntry, selectedCorrection]);

  const navigateToModal = useCallback(
    (prefill?: string) => {
      const params = new URLSearchParams(searchParams?.toString() ?? "");
      params.delete("prefill");
      if (prefill) params.set("prefill", prefill);
      const qs = params.toString();
      router.push(`/dictionary/new${qs ? `?${qs}` : ""}`);
    },
    [router, searchParams]
  );

  const closeAddWordModal = useCallback(() => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.delete("prefill");
    const qs = params.toString();
    router.push(`/dictionary${qs ? `?${qs}` : ""}`);
  }, [router, searchParams]);

  const handleAddWord = useCallback(
    (prefill?: string) => navigateToModal(prefill),
    [navigateToModal]
  );

  const activeProviderMeta = useMemo(
    () => providers.find((p) => p.id === activeProvider),
    [providers, activeProvider]
  );
  const addWordDatasetShort = activeProviderMeta?.shortName ?? "C";

  const handleAddWordSubmit = useCallback(
    async (submission: AddWordSubmission) => {
      // UserWords always belong to the Community provider (see ADR for
      // spec 025 — the registry maps `db.userWords` to `sourceId: 'community'`).
      // We honor `activeProvider` only by switching to Community after save
      // so the new entry is visible.
      await db.userWords.add({
        id: crypto.randomUUID(),
        word: submission.word,
        english: submission.english,
        pos: submission.pos || undefined,
        dialect: submission.dialect,
        createdAt: new Date().toISOString(),
        source: "user",
        flags: ["needs-review"],
        example: submission.example,
      });
      if (activeProvider !== "community") {
        setActiveProvider("community");
      }
      setSelectedId(submission.word);
      closeAddWordModal();
    },
    [activeProvider, closeAddWordModal, setActiveProvider, setSelectedId]
  );

  // ---------- Bulk handlers ----------

  const upsertCorrection = useCallback(
    async (
      headword: string,
      mutate: (existing: WordCorrection | undefined) => {
        flags?: CorrectionFlag[];
        corrections?: CorrectionFields;
      }
    ) => {
      const existing = await WordCorrectionService.getByWord(
        activeProvider,
        headword
      );
      const next = mutate(existing);
      if (existing) {
        await WordCorrectionService.update(existing.id, next);
      } else {
        await WordCorrectionService.create({
          sourceId: activeProvider,
          originalWord: headword,
          corrections: next.corrections ?? {},
          flags: next.flags ?? [],
        });
      }
    },
    [activeProvider]
  );

  const handleBulkMarkResolved = useCallback(async () => {
    // Mark-resolved must clear BOTH:
    //   (a) user-applied flags on an existing correction, and
    //   (b) the ADR-0011 Phase 0 virtual `confidence === 0 → needs-review`
    //       mapping on entries with no prior correction row.
    // We upsert a correction with `flags: []` + `reviewedAt: now`; the
    // virtual-flag predicates (useDictionaryEntries, DictionaryList) honor
    // `reviewedAt` to suppress (a) the row dot and (b) the sidebar count.
    // For community entries the virtual flag's source is `UserWord.flags`
    // via CommunityProvider.toEntry; also clear that row so a state wipe
    // can't resurface the flag from the (now-stale) UserWord side.
    const now = new Date().toISOString();
    for (const entry of checkedEntries) {
      const headword = entry.headword;
      if (entry.sourceId === "community") {
        const row = await db.userWords.where("word").equals(headword).first();
        if (row?.flags?.length) {
          await db.userWords.update(row.id, { flags: [] });
        }
      }
      const existing = await WordCorrectionService.getByWord(
        activeProvider,
        headword
      );
      if (existing) {
        await WordCorrectionService.update(existing.id, {
          flags: [],
          reviewedAt: now,
        });
      } else {
        await WordCorrectionService.create({
          sourceId: activeProvider,
          originalWord: headword,
          corrections: {},
          flags: [],
          reviewedAt: now,
        });
      }
    }
    clearChecked();
  }, [activeProvider, checkedEntries, clearChecked]);

  const handleBulkAddFlag = useCallback(
    async (flag: CorrectionFlag) => {
      for (const headword of checkedIds) {
        await upsertCorrection(headword, (existing) => {
          const flags = new Set(existing?.flags ?? []);
          flags.add(flag);
          return { flags: Array.from(flags) };
        });
      }
      clearChecked();
    },
    [checkedIds, clearChecked, upsertCorrection]
  );

  const handleBulkChangeDialect = useCallback(
    async (dialect: Dialect) => {
      for (const headword of checkedIds) {
        await upsertCorrection(headword, (existing) => ({
          corrections: {
            ...(existing?.corrections ?? {}),
            dialect,
          },
        }));
      }
      clearChecked();
    },
    [checkedIds, clearChecked, upsertCorrection]
  );

  const handleBulkMoveTo = useCallback(
    async (datasetId: string) => {
      // v1: PC ↔ Community only. Source bundles (PC) are read-only, so a
      // "move" can only clone-out to Community. Reverse direction (Community →
      // PC) is a no-op until a PC contribution flow exists.
      if (datasetId !== "community") {
        clearChecked();
        return;
      }
      for (const entry of checkedEntries) {
        if (entry.sourceId === "community") continue;
        const existing = await db.userWords
          .where("word")
          .equals(entry.headword)
          .first();
        if (existing) continue;
        await db.userWords.add({
          id: crypto.randomUUID(),
          word: entry.headword,
          english: entry.definitions[0]?.gloss,
          pos: entry.pos ?? undefined,
          dialect: "common",
          createdAt: new Date().toISOString(),
          source: "user",
        });
      }
      clearChecked();
    },
    [checkedEntries, clearChecked]
  );

  const handleBulkDelete = useCallback(async () => {
    for (const entry of checkedEntries) {
      if (entry.sourceId === "community") {
        const userWord = await db.userWords
          .where("word")
          .equals(entry.headword)
          .first();
        if (userWord) {
          await db.userWords.delete(userWord.id);
        }
        continue;
      }
      const correction = await WordCorrectionService.getByWord(
        entry.sourceId,
        entry.headword
      );
      if (correction) {
        await WordCorrectionService.delete(correction.id);
      }
    }
    clearChecked();
    setConfirmDelete(false);
  }, [checkedEntries, clearChecked]);

  const bulkSummary = useMemo(() => {
    let flagged = 0;
    let withCorrection = 0;
    for (const entry of checkedEntries) {
      const correction = getCorrectionForWord(entry.headword);
      if (correction) {
        // Count a correction row as a "correction" only when it carries
        // real user data — empty `flags: []` + `reviewedAt` rows are pure
        // resolution markers, not corrections.
        const hasCorrectionData =
          Object.keys(correction.corrections).length > 0 || !!correction.notes;
        if (hasCorrectionData) withCorrection += 1;
        if (correction.flags.length > 0) {
          flagged += 1;
        } else if (entry.confidence === 0 && !correction.reviewedAt) {
          flagged += 1;
        }
      } else if (entry.confidence === 0) {
        flagged += 1;
      }
    }
    return { flagged, withCorrection };
  }, [checkedEntries, getCorrectionForWord]);

  // ---------- Keyboard shortcuts (FR-016) ----------
  useWorkbenchShortcuts({
    enabled: !isMobile,
    onSearchFocus: () => {
      if (addWordModalOpen) return;
      searchInputRef.current?.focus();
    },
    onEscape: () => {
      // Modals own their own Escape handling (the <Modal> shell listener
      // calls onClose). The workbench's Esc precedence kicks in only when
      // no modal is open: bulk > query.
      if (addWordModalOpen) return;
      if (confirmDelete) return;
      if (checkedIds.size > 0) {
        clearChecked();
        return;
      }
      if (filters.search) {
        setQuery("");
      }
    },
    onSave: () => {
      if (addWordModalOpen) return;
      if (checkedIds.size > 0) return;
      if (!selectedEntry) return;
      entryDetailRef.current?.save();
    },
    onSubmit: () => {
      if (addWordModalOpen) {
        addWordModalRef.current?.submit();
      }
    },
    onNext: () => {
      if (addWordModalOpen) return;
      nextEntry();
    },
    onPrev: () => {
      if (addWordModalOpen) return;
      prevEntry();
    },
    onToggleBulk: () => {
      if (addWordModalOpen) return;
      if (checkedIds.size > 0) {
        clearChecked();
        return;
      }
      if (selectedId) {
        toggleChecked(selectedId);
      }
    },
  });

  if (isMobile) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <AppHeader
          title="Dictionary"
          icon={<DictionaryIcon className="h-5 w-5" />}
        />
        <MobileDictionary
          entries={entries}
          totalCount={totalCount}
          providers={providers}
          activeProvider={activeProvider}
          setActiveProvider={setActiveProvider}
          filters={filters}
          setFilters={setFilters}
          flagFilter={flagFilter}
          setFlagFilter={setFlagFilter}
          facets={facets}
          selectedEntry={selectedEntry}
          selectedId={selectedId}
          setSelectedId={setSelectedId}
          setQuery={setQuery}
          getCorrectionForWord={getCorrectionForWord}
          page={page}
          pageCount={pageCount}
          setPage={setPage}
          progress={progress}
        />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      <AppHeader
        title="Dictionary"
        icon={<DictionaryIcon className="h-5 w-5" />}
      />
      <div className="flex-1 overflow-hidden">
        <WorkbenchShell
          toolbar={
            bulkMode ? (
              <BulkToolbar
                count={checkedIds.size}
                datasets={providers}
                moveTargets={MOVE_TARGETS}
                activeProvider={activeProvider}
                onClose={clearChecked}
                onMarkResolved={handleBulkMarkResolved}
                onAddFlag={handleBulkAddFlag}
                onMoveTo={handleBulkMoveTo}
                onDelete={() => setConfirmDelete(true)}
              />
            ) : (
              <WorkbenchToolbar
                providers={providers}
                activeProvider={activeProvider}
                onSelectProvider={setActiveProvider}
                progress={progress}
                correctionCount={corrections.length}
                onAddWord={handleAddWord}
              />
            )
          }
          sidebar={
            <DictionarySidebar
              providers={providers}
              activeProvider={activeProvider}
              onSelectProvider={setActiveProvider}
              filters={filters}
              setFilters={setFilters}
              flagFilter={flagFilter}
              setFlagFilter={setFlagFilter}
              facets={facets}
            />
          }
          list={
            <DictionaryList
              entries={entries}
              totalCount={totalCount}
              appliedQuery={filters.search}
              letter={filters.letter}
              selectedId={selectedId}
              onSelect={setSelectedId}
              setQuery={setQuery}
              getCorrectionForWord={getCorrectionForWord}
              page={page}
              pageCount={pageCount}
              pageSize={pageSize}
              setPage={setPage}
              onAddNew={handleAddWord}
              searchInputRef={searchInputRef}
              checkedIds={checkedIds}
              onToggleCheck={toggleChecked}
            />
          }
          detail={
            bulkMode ? (
              <BulkPane
                entries={checkedEntries}
                flaggedCount={bulkSummary.flagged}
                correctionCount={bulkSummary.withCorrection}
                datasets={providers}
                moveTargets={MOVE_TARGETS}
                activeProvider={activeProvider}
                onClearAll={clearChecked}
                onMarkResolved={handleBulkMarkResolved}
                onAddFlag={handleBulkAddFlag}
                onChangeDialect={handleBulkChangeDialect}
                onMoveTo={handleBulkMoveTo}
                onDelete={() => setConfirmDelete(true)}
              />
            ) : (
              <EntryDetail
                ref={entryDetailRef}
                entry={selectedEntry}
                correction={selectedCorrection}
                entryNumber={selectedIndex ?? undefined}
                onPrev={prevEntry}
                onNext={nextEntry}
                onSave={handleSave}
                onMarkResolved={handleMarkResolved}
              />
            )
          }
        />
      </div>
      {confirmDelete ? (
        <ConfirmDialog
          title={`Delete ${checkedIds.size} ${
            checkedIds.size === 1 ? "entry" : "entries"
          }?`}
          message="Corrections and community entries will be removed. Source-bundle entries themselves are read-only and stay intact."
          confirmLabel="Delete"
          variant="destructive"
          onConfirm={handleBulkDelete}
          onCancel={() => setConfirmDelete(false)}
        />
      ) : null}
      <AddWordModal
        ref={addWordModalRef}
        open={addWordModalOpen}
        onClose={closeAddWordModal}
        datasetShort={addWordDatasetShort}
        initialWord={addWordPrefill}
        onSubmit={handleAddWordSubmit}
      />
    </div>
  );
}
