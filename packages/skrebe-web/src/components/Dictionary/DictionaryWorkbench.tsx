"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
// Both from `@/i18n/navigation`: the `/dictionary/new` check below needs the
// unprefixed pathname, and the router must add `/kea` back on push.
import { usePathname, useRouter } from "@/i18n/navigation";
import {
  type Dialect,
  type DictEntry,
  type GlossaryEntry,
  type PartOfSpeech,
  slugifyTitle,
} from "@papia/text-core";
import { downloadBlob } from "@/lib/utils";
import {
  formatCollectionCSV,
  formatCollectionJSON,
} from "@/lib/dictionary/dictionary-io";
import { formatPresetBundle } from "@/lib/preset/preset-bundle-io";
import { AppHeader } from "@/components/AppHeader";
import { useCrossRefIndex } from "@/hooks/useCrossRefIndex";
import { useLiveQuery } from "dexie-react-hooks";
import { useDictionaryEntries } from "@/hooks/useDictionaryEntries";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useWorkbenchShortcuts } from "@/hooks/useWorkbenchShortcuts";
import { WorkbenchShell } from "@/components/workbench/WorkbenchShell";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { WordCorrectionService } from "@/lib/storage/word-corrections";
import { db, DEFAULT_COLLECTION_ID } from "@/lib/storage/db";
import { translationContextService } from "@/lib/storage/translation-context";
import { nanoid } from "nanoid";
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
  WordEntryModal,
  type WordEntryModalHandle,
  type WordEntrySubmission,
} from "./WordEntryModal";
import type { EntryDetailHandle } from "./EntryDetail";
import { MobileDictionary } from "./mobile/MobileDictionary";
import {
  NewCollectionModal,
  type CollectionFormSubmission,
} from "./NewCollectionModal";
import { CollectionEmptyState } from "./CollectionEmptyState";
import {
  ImportCollectionDialog,
  type ImportTarget,
} from "./ImportCollectionDialog";
import { GlossaryEntryModal } from "./GlossaryEntryModal";
import { ImportBundlePreviewModal } from "./ImportBundlePreviewModal";
import { commitPresetBundle } from "@/lib/preset/preset-bundle-import";
import type { PapiaPresetBundle } from "@/lib/preset/preset-bundle-io";

// DictEntry.dialects is DialectTag[] (per-island tags); CollectionEntry.dialect
// is the narrower Badiu/Sanpajudu/common union. Map to the narrow form when
// possible, fall back to "common" otherwise.
function narrowDialect(tag: string | undefined): Dialect {
  if (tag === "badiu" || tag === "sanpajudu" || tag === "common") return tag;
  return "common";
}

export function DictionaryWorkbench() {
  const isMobile = useIsMobile();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const addWordModalRef = useRef<WordEntryModalHandle | null>(null);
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
    bundledProviders,
    collectionProviders,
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
    hiddenCount,
    showHidden,
  } = useDictionaryEntries();

  // Spec 049 T-08: live cross-ref index for the glossary inlay (EntryDetail)
  // and per-row G badges (DictionaryListRow, T-09). Derives from
  // `globalGlossary` + `collections` + `collectionEntries` Dexie tables.
  const crossRefIndex = useCrossRefIndex();

  // Spec 049 T-17/T-18: FR-004 composer state. `composerEntry === null` keeps
  // the modal closed; setting it opens the modal pre-filled from that entry.
  // Both EntryDetail's empty-state button and the row kebab set this state.
  const [composerEntry, setComposerEntry] = useState<DictEntry | null>(null);

  // Live `globalGlossary` snapshot for the duplicate-guard banner inside the
  // composer (FR-004). Same subscription pattern the editor uses via
  // `useEffectiveGlossary`, but the composer needs the *raw* writable set
  // (not the merged effective glossary) — bundle glossary entries can't be
  // edited from the dictionary surface anyway.
  const globalGlossarySnapshot = useLiveQuery<GlossaryEntry[]>(
    () => db.globalGlossary.toArray(),
    []
  );
  const globalGlossary = useMemo(
    () => globalGlossarySnapshot ?? [],
    [globalGlossarySnapshot]
  );

  // Spec 049 T-11/T-12/T-14: live snapshot of opted-in translation-context
  // IDs (FR-005). Drives the per-row MiniToggle (sidebar + mobile), the
  // toolbar "Translation context: on" pill (toolbar count), and the
  // delete-handler reconciliation so the orphan-ID guarantee in T-14 stays
  // honest in the UI between Dexie writes. Memoized so the `[]` fallback
  // doesn't churn callback deps on every render.
  const translationContextSnapshot = useLiveQuery<string[]>(async () => {
    const row = await db.userPreferences.get("translationContextCollections");
    return Array.isArray(row?.value) ? (row.value as string[]) : [];
  }, []);
  const enabledTranslationContextIds = useMemo(
    () => translationContextSnapshot ?? [],
    [translationContextSnapshot]
  );
  const handleToggleTranslationContext = useCallback(
    async (collectionId: string) => {
      const next = enabledTranslationContextIds.includes(collectionId)
        ? translationContextService.remove(collectionId)
        : translationContextService.add(collectionId);
      await next;
    },
    [enabledTranslationContextIds]
  );

  const [confirmDelete, setConfirmDelete] = useState(false);
  // Collection-CRUD modal state. `mode` discriminates create vs rename, so
  // the same `NewCollectionModal` component handles both per FR-009.
  const [collectionModal, setCollectionModal] = useState<{
    mode: "create" | "rename";
    id?: string;
    initialName?: string;
  } | null>(null);
  // Confirm-dialog state for collection delete (separate from the bulk-delete
  // confirm above so the two never collide on a hot path).
  const [confirmDeleteCollection, setConfirmDeleteCollection] = useState<{
    id: string;
    name: string;
    entryCount: number;
  } | null>(null);
  // Import-collection dialog state (T-25). `target` distinguishes
  // "import into this empty collection" (empty-state CTA) from
  // "create new from file" (sidebar header).
  const [importDialog, setImportDialog] = useState<{
    open: boolean;
    target?: ImportTarget;
  } | null>(null);

  // Spec 049 T-22/T-23: bundle-import preview modal state. A simple
  // boolean — the modal owns its own parse/preview/write phase
  // machine (mirrors `ImportCollectionDialog`).
  const [importBundleOpen, setImportBundleOpen] = useState(false);

  // Dynamic move-to targets (FR-014 / T-20): writable user collections.
  // Bundled providers (PC) are NOT move targets — you can't move INTO a
  // bundled dataset per the spec.
  const moveTargetIds = useMemo(
    () => collectionProviders.map((p) => p.id),
    [collectionProviders]
  );
  const isCollectionProvider = useCallback(
    (id: string) => collectionProviders.some((p) => p.id === id),
    [collectionProviders]
  );

  // Empty-state gate (FR-012 / T-21): true when the active provider is a
  // user collection with zero entries. Distinguished from "filter excluded
  // everything" (which DictionaryList already handles) by reading the raw
  // `entryCount` off `meta`, not the filtered list length.
  const activeCollectionMeta = useMemo(
    () => collectionProviders.find((p) => p.id === activeProvider),
    [collectionProviders, activeProvider]
  );
  const showEmptyCollectionState =
    !!activeCollectionMeta && activeCollectionMeta.entryCount === 0;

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

  // Destination-picker options for AddWordModal (T-23): writable user
  // collections only. Bundled providers are never targets. Default-pick
  // logic: active provider if it is itself a user collection, otherwise
  // the first registered user collection. `DEFAULT_COLLECTION_ID` only
  // exists as a Collection row on devices that ran the v9→v10 userWords
  // migration — using it as a synthetic fallback on fresh devices wrote
  // orphan entries whose collectionId didn't match any Collection row.
  const addWordCollections = useMemo(
    () => collectionProviders.map((p) => ({ id: p.id, name: p.name })),
    [collectionProviders]
  );
  const addWordDefaultCollectionId = useMemo(
    () =>
      isCollectionProvider(activeProvider)
        ? activeProvider
        : (collectionProviders[0]?.id ?? ""),
    [activeProvider, isCollectionProvider, collectionProviders]
  );

  const handleAddWordSubmit = useCallback(
    async (submission: WordEntrySubmission) => {
      // Workbench only opens this modal in `mode='add'` — narrow on the
      // discriminant so the destinationCollectionId field is available.
      if (submission.mode !== "add") return;
      // Writes land in the picked destination collection (T-23). The
      // payload guarantees `destinationCollectionId` is set because the
      // modal seeds it from `addWordDefaultCollectionId` on open. Reject
      // any id that doesn't match a registered user collection so the
      // modal surfaces an error rather than silently writing an orphan.
      const collectionId = submission.destinationCollectionId;
      if (!collectionProviders.some((p) => p.id === collectionId)) {
        throw new Error(
          "Pick a writable collection — that destination no longer exists."
        );
      }
      const newId = nanoid();
      await db.collectionEntries.add({
        id: newId,
        collectionId,
        word: submission.word,
        english: submission.english,
        pos: submission.pos || undefined,
        dialect: submission.dialect,
        createdAt: Date.now(),
        flags: ["needs-review"],
        example: submission.example,
      });
      if (activeProvider !== collectionId) {
        setActiveProvider(collectionId);
      }
      setSelectedId(newId);
      closeAddWordModal();
    },
    [
      activeProvider,
      collectionProviders,
      closeAddWordModal,
      setActiveProvider,
      setSelectedId,
    ]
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
    // For user-collection entries the virtual flag's source is
    // `CollectionEntry.flags` via UserCollectionProvider.toEntry; also clear
    // that row so a state wipe can't resurface the flag from the (now-stale)
    // collection side. `entry.uid` IS the collectionEntries row id.
    const now = new Date().toISOString();
    for (const entry of checkedEntries) {
      const headword = entry.headword;
      const isCollectionEntry = isCollectionProvider(entry.sourceId);
      if (isCollectionEntry) {
        const row = await db.collectionEntries.get(entry.uid);
        if (row?.flags?.length) {
          await db.collectionEntries.update(row.id, { flags: [] });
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
  }, [activeProvider, checkedEntries, clearChecked, isCollectionProvider]);

  const handleBulkAddFlag = useCallback(
    async (flag: CorrectionFlag) => {
      // `checkedIds` holds DictEntry.uid post-T-15; bulk handlers iterate
      // `checkedEntries` (already the correction-overlaid set) so the
      // upsert keys land on the right headword.
      for (const entry of checkedEntries) {
        await upsertCorrection(entry.headword, (existing) => {
          const flags = new Set(existing?.flags ?? []);
          flags.add(flag);
          return { flags: Array.from(flags) };
        });
      }
      clearChecked();
    },
    [checkedEntries, clearChecked, upsertCorrection]
  );

  const handleBulkChangeDialect = useCallback(
    async (dialect: Dialect) => {
      for (const entry of checkedEntries) {
        await upsertCorrection(entry.headword, (existing) => ({
          corrections: {
            ...(existing?.corrections ?? {}),
            dialect,
          },
        }));
      }
      clearChecked();
    },
    [checkedEntries, clearChecked, upsertCorrection]
  );

  const handleBulkMoveTo = useCallback(
    async (datasetId: string) => {
      // Move targets are dynamic — any user collection. Bundled providers
      // (PC) are NEVER valid destinations per FR-014. The picker upstream
      // already filters them out; this guard is defense-in-depth.
      if (!isCollectionProvider(datasetId)) {
        clearChecked();
        return;
      }
      for (const entry of checkedEntries) {
        // Skip entries that already belong to the target collection.
        if (entry.sourceId === datasetId) continue;
        // Bundled → user-collection: clone the entry into the target.
        // User-collection → user-collection: also a clone (true relocation
        // requires deleting the source row, deferred to a future iteration).
        // Lookup keys the [collectionId+word] index by raw `entry.headword`
        // so it matches the raw value the write side stores below — earlier
        // .toLowerCase() here caused the dedupe to miss its own prior write
        // for any uppercased headword and silently produced duplicates.
        const existing = await db.collectionEntries
          .where("[collectionId+word]")
          .equals([datasetId, entry.headword])
          .first();
        if (existing) continue;
        await db.collectionEntries.add({
          id: nanoid(),
          collectionId: datasetId,
          word: entry.headword,
          english: entry.definitions[0]?.gloss,
          pos: entry.pos ?? undefined,
          // Preserve the source entry's dialect when it maps to the
          // collections-side Dialect union (Badiu/Sanpajudu/common); other
          // DialectTag values (per-island tags from DictEntry) fall back to
          // "common" — the prior `isCollectionEntry ? "common" : "common"`
          // ternary silently stripped dialect on every move.
          dialect: narrowDialect(entry.dialects[0]),
          createdAt: Date.now(),
        });
      }
      clearChecked();
    },
    [checkedEntries, clearChecked, isCollectionProvider]
  );

  // ---------- Collection CRUD (T-18) ----------

  const handleCreateCollection = useCallback(() => {
    setCollectionModal({ mode: "create" });
  }, []);

  const handleImportNewCollection = useCallback(() => {
    setImportDialog({ open: true });
  }, []);

  const handleImportIntoActiveCollection = useCallback(() => {
    if (!activeCollectionMeta) return;
    setImportDialog({
      open: true,
      target: { id: activeCollectionMeta.id, name: activeCollectionMeta.name },
    });
  }, [activeCollectionMeta]);

  const handleImportLanded = useCallback(
    (collectionId: string, _importedCount: number) => {
      if (activeProvider !== collectionId) {
        setActiveProvider(collectionId);
      }
    },
    [activeProvider, setActiveProvider]
  );

  // Spec 049 T-22: open the bundle-import preview modal.
  const handleImportBundle = useCallback(() => {
    setImportBundleOpen(true);
  }, []);

  // Spec 049 T-23: commit handler passed to ImportBundlePreviewModal.
  // Resolves the existing collection-name set from the workbench's
  // current `collectionProviders` snapshot (mirrors the duplicate-source
  // set, which the modal already computed). Runs the atomic
  // `commitPresetBundle` and flips `activeProvider` so the imported
  // collection opens immediately on commit.
  const handleCommitBundle = useCallback(
    async (bundle: PapiaPresetBundle, existingSources: Set<string>) => {
      // Collision-check the landing name against EVERY registered provider
      // (bundled + user), not just user collections — otherwise a bundle
      // named "Peace Corps" lands as a second "Peace Corps" alongside the
      // bundled dataset and the sidebar shows two indistinguishable rows.
      const existingNames = new Set(providers.map((p) => p.name));
      const result = await commitPresetBundle(
        bundle,
        existingSources,
        existingNames,
        db
      );
      setActiveProvider(result.landingCollectionId);
      return {
        landingCollectionId: result.landingCollectionId,
        glossaryAdded: result.glossaryAdded,
        glossarySkipped: result.glossarySkipped,
      };
    },
    [providers, setActiveProvider]
  );

  const handleRenameCollection = useCallback(
    (id: string) => {
      const meta = collectionProviders.find((p) => p.id === id);
      if (!meta) return;
      setCollectionModal({ mode: "rename", id, initialName: meta.name });
    },
    [collectionProviders]
  );

  const handleExportCollection = useCallback(
    async (id: string, format: "csv" | "json" | "bundle") => {
      const meta = collectionProviders.find((p) => p.id === id);
      if (!meta) return;
      const rows = await db.collectionEntries
        .where("collectionId")
        .equals(id)
        .toArray();
      // Stable on-disk ordering: oldest first by createdAt (mirrors the
      // sidebar's chronological default). Falls back to id when timestamps
      // collide (Dexie auto-indexes are millisecond-coarse).
      rows.sort(
        (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)
      );
      const slug = slugifyTitle(meta.name) || "collection";
      if (format === "csv") {
        const text = formatCollectionCSV(rows);
        downloadBlob(
          new Blob([text], { type: "text/csv" }),
          `${slug}-collection.csv`
        );
      } else if (format === "json") {
        const text = formatCollectionJSON({ name: meta.name, entries: rows });
        downloadBlob(
          new Blob([text], { type: "application/json" }),
          `${slug}-collection.json`
        );
      } else {
        // Spec-049 FR-007: joint preset bundle (collection + every
        // device-local glossary entry). The kebab item is gated upstream
        // when `globalGlossary` is empty, but we re-read the live
        // snapshot here so a race between menu open and click can't ship
        // a stale empty array.
        const allGlossary = await db.globalGlossary.toArray();
        const text = formatPresetBundle(
          { name: meta.name, entries: rows },
          allGlossary
        );
        const date = new Date().toISOString().slice(0, 10);
        downloadBlob(
          new Blob([text], { type: "application/json" }),
          `${slug}-bundle-${date}.papia-preset.json`
        );
      }
    },
    [collectionProviders]
  );

  const handleDeleteCollection = useCallback(
    (id: string) => {
      // Hard-gate: the default collection has no Delete affordance in the
      // sidebar, but defend at the handler too so a stale callback can't
      // wipe it via direct invocation.
      if (id === DEFAULT_COLLECTION_ID) return;
      const meta = collectionProviders.find((p) => p.id === id);
      if (!meta) return;
      setConfirmDeleteCollection({
        id,
        name: meta.name,
        entryCount: meta.entryCount,
      });
    },
    [collectionProviders]
  );

  const performDeleteCollection = useCallback(async () => {
    const target = confirmDeleteCollection;
    if (!target) return;
    if (target.id === DEFAULT_COLLECTION_ID) {
      // Defense-in-depth — UI prevents this path; if it ever fires, bail.
      setConfirmDeleteCollection(null);
      return;
    }
    await db.transaction(
      "rw",
      db.collections,
      db.collectionEntries,
      async () => {
        await db.collectionEntries
          .where("collectionId")
          .equals(target.id)
          .delete();
        await db.collections.delete(target.id);
      }
    );
    // spec-049 FR-005 deletion reconciliation: drop the deleted collection's
    // ID from the enabled translation-context list BEFORE the modal closes
    // and BEFORE the active-provider fallback. Awaiting here (same handler,
    // no separate effect) prevents the render-cycle race window where a
    // translate call between the Dexie delete and a deferred prefs cleanup
    // could observe the orphan ID and send it through the prompt builder.
    await translationContextService.remove(target.id);
    // If the active provider is the one we just deleted, fall back to the
    // default collection so the workbench keeps a stable view.
    if (activeProvider === target.id) {
      setActiveProvider(DEFAULT_COLLECTION_ID);
    }
    setConfirmDeleteCollection(null);
  }, [confirmDeleteCollection, activeProvider, setActiveProvider]);

  const handleCollectionFormSubmit = useCallback(
    async ({ name }: CollectionFormSubmission) => {
      if (!collectionModal) return;
      const now = Date.now();
      if (collectionModal.mode === "create") {
        const newId = nanoid();
        await db.collections.add({
          id: newId,
          name,
          createdAt: now,
          updatedAt: now,
        });
        // Switch to the freshly-created collection so the empty-state CTAs
        // land in the right context.
        setActiveProvider(newId);
      } else if (collectionModal.id) {
        await db.collections.update(collectionModal.id, {
          name,
          updatedAt: now,
        });
      }
      setCollectionModal(null);
    },
    [collectionModal, setActiveProvider]
  );

  const handleBulkDelete = useCallback(async () => {
    for (const entry of checkedEntries) {
      const isCollectionEntry = isCollectionProvider(entry.sourceId);
      if (isCollectionEntry) {
        // entry.uid IS the collectionEntries row id (ADR-0020 / T-11).
        await db.collectionEntries.delete(entry.uid);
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
  }, [checkedEntries, clearChecked, isCollectionProvider]);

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

  // Modals that need to mount in BOTH mobile + desktop branches live at the
  // fragment root below so the mobile early-return doesn't leave them behind
  // (spec 048 T-32 carry: pre-fix, tapping mobile's "+ New collection" or
  // "Import file" pill was a no-op because the modal mounts were nested
  // inside the desktop-only return).
  const sharedModals = (
    <>
      <NewCollectionModal
        open={collectionModal !== null}
        mode={collectionModal?.mode}
        initialName={collectionModal?.initialName ?? ""}
        onClose={() => setCollectionModal(null)}
        onSubmit={handleCollectionFormSubmit}
      />
      <ImportCollectionDialog
        open={importDialog?.open ?? false}
        onClose={() => setImportDialog(null)}
        target={importDialog?.target}
        onImported={handleImportLanded}
      />
      <ImportBundlePreviewModal
        open={importBundleOpen}
        onClose={() => setImportBundleOpen(false)}
        existingGlossary={globalGlossary}
        onCommit={handleCommitBundle}
      />
      {confirmDeleteCollection ? (
        <ConfirmDialog
          title={`Delete "${confirmDeleteCollection.name}"?`}
          message={`This permanently removes the collection and its ${confirmDeleteCollection.entryCount} ${
            confirmDeleteCollection.entryCount === 1 ? "entry" : "entries"
          }. Corrections in other collections are unaffected. This can't be undone.`}
          confirmLabel="Delete collection"
          variant="destructive"
          onConfirm={performDeleteCollection}
          onCancel={() => setConfirmDeleteCollection(null)}
        />
      ) : null}
    </>
  );

  if (isMobile) {
    return (
      <>
        <div className="flex min-h-screen flex-col bg-background">
          <AppHeader />
          <MobileDictionary
            entries={entries}
            totalCount={totalCount}
            providers={providers}
            bundledProviders={bundledProviders}
            collectionProviders={collectionProviders}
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
            onCreateCollection={handleCreateCollection}
            onImportCollection={handleImportNewCollection}
            enabledTranslationContextIds={enabledTranslationContextIds}
            onToggleTranslationContext={handleToggleTranslationContext}
          />
        </div>
        {sharedModals}
      </>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      <AppHeader />
      <div className="flex-1 overflow-hidden">
        <WorkbenchShell
          toolbar={
            bulkMode ? (
              <BulkToolbar
                count={checkedIds.size}
                datasets={providers}
                moveTargets={moveTargetIds}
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
                onAddWord={() => handleAddWord()}
                translationContextCount={enabledTranslationContextIds.length}
              />
            )
          }
          sidebar={
            <DictionarySidebar
              bundledProviders={bundledProviders}
              collectionProviders={collectionProviders}
              activeProvider={activeProvider}
              onSelectProvider={setActiveProvider}
              filters={filters}
              setFilters={setFilters}
              flagFilter={flagFilter}
              setFlagFilter={setFlagFilter}
              facets={facets}
              onCreateCollection={handleCreateCollection}
              onImportCollection={handleImportNewCollection}
              onImportBundle={handleImportBundle}
              onRenameCollection={handleRenameCollection}
              onExportCollection={handleExportCollection}
              glossaryEmpty={globalGlossary.length === 0}
              onDeleteCollection={handleDeleteCollection}
              enabledTranslationContextIds={enabledTranslationContextIds}
              onToggleTranslationContext={handleToggleTranslationContext}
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
              crossRefIndex={crossRefIndex}
              onCreateGlossaryPolicy={setComposerEntry}
              hiddenCount={hiddenCount}
              onShowHidden={showHidden}
            />
          }
          detail={
            bulkMode ? (
              <BulkPane
                entries={checkedEntries}
                flaggedCount={bulkSummary.flagged}
                correctionCount={bulkSummary.withCorrection}
                datasets={providers}
                moveTargets={moveTargetIds}
                activeProvider={activeProvider}
                onClearAll={clearChecked}
                onMarkResolved={handleBulkMarkResolved}
                onAddFlag={handleBulkAddFlag}
                onChangeDialect={handleBulkChangeDialect}
                onMoveTo={handleBulkMoveTo}
                onDelete={() => setConfirmDelete(true)}
              />
            ) : showEmptyCollectionState && activeCollectionMeta ? (
              <CollectionEmptyState
                collectionName={activeCollectionMeta.name}
                dotClass="bg-success"
                onAddWord={() => handleAddWord()}
                onImport={handleImportIntoActiveCollection}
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
                crossRefIndex={crossRefIndex}
                onCreateGlossaryPolicy={
                  selectedEntry
                    ? () => setComposerEntry(selectedEntry)
                    : undefined
                }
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
      <WordEntryModal
        ref={addWordModalRef}
        mode="add"
        context="workbench"
        open={addWordModalOpen}
        onClose={closeAddWordModal}
        collections={addWordCollections}
        defaultCollectionId={addWordDefaultCollectionId}
        initialWord={addWordPrefill}
        onSubmit={handleAddWordSubmit}
      />
      {/* Spec 049 T-17/T-18: FR-004 "Create glossary policy" composer.
          Prefill mirrors EntryDetail's `baseEnglish`/`baseWord` derivation so
          the modal always sees the post-correction view (Risk 2). */}
      {(() => {
        if (!composerEntry) return null;
        const composerCorrection = getCorrectionForWord(composerEntry.headword);
        const composerEffectiveEnglish =
          composerCorrection?.corrections.english ??
          composerEntry.definitions[0]?.gloss ??
          "";
        const composerEffectiveHeadword =
          composerCorrection?.corrections.word ?? composerEntry.headword;
        const composerPrefillContext =
          composerEntry.definitions[0]?.examples?.[0] ?? "";
        return (
          <GlossaryEntryModal
            open={composerEntry !== null}
            onClose={() => setComposerEntry(null)}
            mode="from-dictionary"
            context="dictionary"
            sourceEntry={composerEntry}
            effectiveEnglish={composerEffectiveEnglish}
            effectiveHeadword={composerEffectiveHeadword}
            prefillContext={composerPrefillContext}
            prefillNotes={composerCorrection?.notes ?? ""}
            existingGlossary={globalGlossary}
          />
        );
      })()}
      {sharedModals}
    </div>
  );
}
