"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useLintTooltipLabels } from "@/hooks/useLintTooltipLabels";
import { useEditorExtensionLabels } from "@/hooks/useEditorExtensionLabels";
import { useParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { toast } from "sonner";
import type {
  DocumentBundle,
  Annotation,
  BundleMode,
  GlossaryEntry,
  Proposal,
  ReviewRecord,
  SuggestionCandidate,
  TMEntry,
} from "@papia/text-core";
import {
  LANGUAGE,
  variantToPreference,
  buildSkrebeEditorPath,
  getBundleMode,
  segmentParagraphs,
  deriveSegments,
  normalizeTMKey,
  tmLookup,
  paragraphHash,
  paragraphId as buildParagraphId,
  dictionaryWord,
} from "@papia/text-core";
import { toGlossaryContext, toUserWordContext } from "@/lib/prompts";
import { EditorSelection } from "@codemirror/state";
import { EditorView as CMEditorView } from "@codemirror/view";
import { Sidebar } from "@/components/Sidebar";
import { BundleList } from "@/components/sidebar/BundleList";
import { FileTree } from "@/components/sidebar/FileTree";
import { Header } from "@/components/Header";
import { EditorView } from "@/components/EditorView";
import type { PaneToggleAction } from "@/components/SplitView";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { IssuesPanel } from "@/components/IssuesPanel";
import { ReviewLogPanel } from "@/components/ReviewLogPanel";
import { VersionHistoryPanel } from "@/components/VersionHistoryPanel";
import { GlossaryPanel } from "@/components/GlossaryPanel";
import {
  GlossaryEntryModal,
  type GlossaryScope,
} from "@/components/Dictionary/GlossaryEntryModal";
import { ImportScopeDialog } from "@/components/ImportScopeDialog";
import { WordListPanel } from "@/components/WordListPanel";
import { TranslationMemoryPanel } from "@/components/TranslationMemoryPanel";
import { useTranslationMemory } from "@/hooks/useTranslationMemory";
import { replaceParagraphAtOffset } from "@/lib/editor/tm-insert";
import { PanelIconStrip } from "@/components/PanelIconStrip";
import { PanelDock } from "@/components/PanelDock";
import { SecondaryPanelDock } from "@/components/SecondaryPanelDock";
import { OpenBesideChooser } from "@/components/OpenBesideChooser";
import { usePanelWidth } from "@/hooks/usePanelWidth";
import { useViewportAtLeast } from "@/hooks/useViewportAtLeast";
import { companionsOf, type PanelKey } from "@/lib/editor/panel-companions";
import { resolveCheckCompletion } from "@/lib/editor/check-completion";
import {
  reconcileSecondary,
  promoteOnPrimaryClose,
  toggleSplit,
  isPanelKey,
  isPanelVisible,
  type SecondaryState,
} from "@/lib/editor/dual-pane";
import {
  WordEntryModal,
  type WordEntrySubmission,
} from "@/components/Dictionary/WordEntryModal";
import { Spinner } from "@/components/ui/Spinner";
import { Drawer } from "@/components/ui/Drawer";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { MobileTabBar } from "@/components/MobileTabBar";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useLiveQuery } from "dexie-react-hooks";
import { nanoid } from "nanoid";
import type { UserWord } from "@/lib/storage/db";
import {
  db,
  DEFAULT_COLLECTION_ID,
  DEFAULT_COLLECTION_NAME,
} from "@/lib/storage/db";
import { UserWordService } from "@/lib/storage/user-words";
import type { EditorHandle } from "@/components/Editor";
import { pruneVersions } from "@/lib/storage/versions";
import { exportMarkdown } from "@/lib/storage/export";
import {
  useStorageAdapter,
  useStorageMode,
} from "@/components/storage/StorageModeProvider";
import { FileExistsError } from "@/lib/storage/adapter";
import { getSidebarCollapsed, setSidebarCollapsed } from "@/lib/sidebar-config";
import { useAutosave } from "@/hooks/useAutosave";
import { useAutosaveOnSwitch } from "@/hooks/useAutosaveOnSwitch";
import { useExternalEditDetection } from "@/hooks/useExternalEditDetection";
import {
  captureSessionState,
  restoreSessionState,
} from "@/lib/project/session-state";
import {
  clearActiveFile,
  getActiveFile,
  setActiveFile,
} from "@/lib/project/active-file";
import { showIdbDeepLinkFallbackToast } from "@/lib/project/idb-deep-link-fallback-toast";
// spec 051 (T-17): the open-document state slice (annotations, segments, review
// log, version history, TM ingestion) is now owned by `useSkrebeController` from
// `@papia/skrebe-editor`. The host keeps everything else (FS orchestration,
// autosave loop, useEffectiveGlossary, useSuggestions, useProofread, chrome).
import {
  useSkrebeController,
  type TMIngestionSkipReason,
} from "@papia/skrebe-editor";
import { TranslationMemoryService } from "@/lib/storage/translation-memory";
// Deep-link auto-reopen (from main): saved-handle reopen + FS-mode flip.
import {
  AUTO_REOPEN_TOAST_ID,
  tryAutoReopenOnDeepLink,
} from "@/lib/project/auto-reopen-on-deep-link";
import { saveDirHandle } from "@/lib/storage/dir-handle-store";
import { useSuggestions } from "@/hooks/useSuggestions";
import { useEffectiveGlossary } from "@/hooks/useEffectiveGlossary";
import { useDictionaryContext } from "@/hooks/useDictionaryContext";
import { useProjectConfig } from "@/hooks/useProjectConfig";
import { resolveEffectiveGlossary } from "@/lib/glossary/project-glossary-source";
import { GlobalGlossaryService } from "@/lib/storage/global-glossary";
import type { SegmentDecoration } from "@/lib/editor/segment-decorations";
import {
  applyCandidateInEditor,
  suggestionBridge,
} from "@/lib/editor/lint-decorations";
import { useSettings } from "@/context/SettingsContext";
import type { Variant, BundleListItem, RightPanel } from "@/types";

// spec 050 — proofread mode (W3 + W4).
import { ProofreadPopover } from "@/components/proofread/ProofreadPopover";
import { AlternativesPopover } from "@/components/AlternativesPopover";
import { useAlternativesPopover } from "@/lib/editor/useAlternativesPopover";
import { ProofreadToolbar } from "@/components/proofread/ProofreadToolbar";
import type { ProofreadRegister } from "@/components/proofread/ProofreadToolbar";
import { ProposalRail } from "@/components/proofread/ProposalRail";
import { ProposalSheet } from "@/components/proofread/mobile/ProposalSheet";
import { useProofread } from "@/hooks/useProofread";
import { useWorkbenchShortcuts } from "@/hooks/useWorkbenchShortcuts";
import {
  applyProposalInEditor,
  StaleProposalError,
} from "@/lib/editor/proofread-apply";
import { findLiveParagraphByHashPrefix } from "@/lib/proofread/locate-paragraph";
import {
  proofreadSnapshotsEqual,
  serializeForPersistence,
  type ProofreadProposal,
} from "@/lib/proofread/types";
import {
  acceptAllHunks,
  buildHunks,
  clearProposalEffect,
  proposalField,
  setLooksGoodEffect,
  setOverlayBridgeEffect,
  setParagraphAnchorsEffect,
  setProposalEffect,
  type ActiveProposal,
  type ParagraphAnchor,
  type ProofreadOverlayBridge,
  type SpanRect,
} from "@/lib/editor/proofread-overlay";
import { formatAcceptAllToast, runAcceptAll } from "@/lib/proofread/accept-all";
import { computeCorrectionStats } from "@/lib/proofread/correction-stats";
import { chipsFromProposal } from "@/lib/proofread/rule-labels";
import { useChipLabeler } from "@/hooks/useChipLabeler";
import {
  setActiveProposalsEffect,
  type ActiveProposalRecord,
} from "@/lib/proofread/stale-detector";
import type { ProofreadParagraphRequest } from "@/services/proofreadService";

// Stable placeholder fed to `useSkrebeController` while `bundle` is still
// loading (null). It carries NO source/target, so the controller's
// open-document hooks behave exactly as the host's old `useAnnotations(null)` /
// `useSegments(bundle:null)` did (empty annotations, no segment reconcile on
// first paint). The host still gates the editor JSX on its own `bundle`.
const EMPTY_BUNDLE: DocumentBundle = {
  version: "0.3",
  meta: { id: "", title: "", createdAt: "", updatedAt: "" },
  reviewLog: [],
  versions: [],
};

/**
 * TM-ingestion skip reason → `editor` catalog key.
 *
 * `@papia/skrebe-editor` exports `tmIngestionSkipMessage()`, which returns these
 * sentences in English and cannot reach this app's catalog — it is a separate
 * package, outside spec 070's audited surface. Mapping the discriminant here
 * lets the toast be translated without changing that package.
 *
 * Typed as a total `Record` on purpose: that preserves the guarantee the
 * upstream `switch` was written for — adding a `TMIngestionSkipReason` is a
 * compile error here until it has a message, rather than silently falling back
 * to a generic one.
 */
const TM_SKIP_KEYS: Record<TMIngestionSkipReason, string> = {
  "not-aligned": "tmSkipNotAligned",
  "segment-not-found": "tmSkipGeneric",
  "paragraph-missing": "tmSkipGeneric",
};

export default function EditorPage() {
  const t = useTranslations("editor");
  const tPanels = useTranslations("panels");
  const tCommon = useTranslations("common");
  const tOverlay = useTranslations("proofread.overlay");
  const chipLabel = useChipLabeler();
  const format = useLocaleFormat();
  const params = useParams();
  const router = useRouter();
  const bundleId = params.id as string;

  // Settings from context
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const adapter = useStorageAdapter();
  const { mode: storageMode, setMode, registerFsAdapter } = useStorageMode();

  // State
  const [bundles, setBundles] = useState<BundleListItem[]>([]);
  const [bundle, setBundle] = useState<DocumentBundle | null>(null);
  const [variant, setVariant] = useState<Variant>("Sotavento");
  const [sidebarCollapsed, setSidebarCollapsedState] = useState(false);
  const [isSidebarDrawerOpen, setIsSidebarDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Right panel state (mutual exclusivity)
  const [activeRightPanel, setActiveRightPanel] = useState<RightPanel>("none");
  const [secondaryPanel, setSecondaryPanel] = useState<SecondaryState>(null);
  const isWide = useViewportAtLeast(1440);
  // Split affordance shows only on wide viewports with a pairable primary.
  const canSplit =
    isWide &&
    activeRightPanel !== "none" &&
    companionsOf(activeRightPanel as PanelKey).length > 0;
  const { width: panelWidth, setWidth: setPanelWidth } = usePanelWidth();
  const isIssuesPanelExpanded = activeRightPanel === "issues";
  // Spec 050 refactor / W5 — docked Proofread panel; mutually exclusive with
  // the other right-strip panels. Mounted alongside IssuesPanel etc. below.
  const isProofreadPanelExpanded = activeRightPanel === "proofread";
  const isVersionHistoryExpanded = activeRightPanel === "history";
  const isGlossaryExpanded = activeRightPanel === "glossary";
  const isWordListExpanded = activeRightPanel === "wordlist";
  const isReviewLogExpanded = activeRightPanel === "reviewlog";
  const isTMExpanded = activeRightPanel === "tm";
  // Spec 057 (G7) — Translation Memory panel. Live store + the target cursor
  // offset that drives the "Matches for this paragraph" region. The cursor is
  // only tracked while the panel is visible (see `onTargetSelectionChange`).
  const {
    entries: tmEntries,
    count: tmCount,
    deleteEntry: tmDeleteEntry,
    clearAll: tmClearAll,
  } = useTranslationMemory();
  const [tmCursor, setTMCursor] = useState(0);
  const isTMVisibleAsSecondary = secondaryPanel === "tm";
  const [activeAnnotationId, setActiveAnnotationId] = useState<
    string | undefined
  >();
  const [currentIssueIndex, setCurrentIssueIndex] = useState(-1);

  // Import loading states
  const [isImportingGlossary, setIsImportingGlossary] = useState(false);
  const [isImportingWordList, setIsImportingWordList] = useState(false);
  const [isImportScopeDialogOpen, setIsImportScopeDialogOpen] = useState(false);

  // Glossary form state
  const [glossaryFormEntry, setGlossaryFormEntry] = useState<
    GlossaryEntry | undefined
  >();
  const [glossaryFormInitialSource, setGlossaryFormInitialSource] = useState<
    string | undefined
  >();
  const [glossaryFormInitialTarget, setGlossaryFormInitialTarget] = useState<
    string | undefined
  >();
  const [isGlossaryFormOpen, setIsGlossaryFormOpen] = useState(false);

  // User word list state (global, persisted in IndexedDB)
  const [userWords, setUserWords] = useState<UserWord[]>([]);
  const [userWordFormEntry, setUserWordFormEntry] = useState<
    UserWord | undefined
  >();
  const [userWordInitialText, setUserWordInitialText] = useState<
    string | undefined
  >();
  const [isUserWordFormOpen, setIsUserWordFormOpen] = useState(false);

  // Word corrections (reactive, from IndexedDB)
  const wordCorrectionsQuery = useLiveQuery(
    () => db.wordCorrections.toArray(),
    []
  );
  const wordCorrections = useMemo(
    () => wordCorrectionsQuery ?? [],
    [wordCorrectionsQuery]
  );

  // Convert corrections to UserWordEntry-shaped objects for linter suppression
  const correctionAsUserWords = useMemo(
    () =>
      wordCorrections
        .filter((c) => c.corrections.word)
        .map((c) => ({
          id: c.id,
          word: c.corrections.word!,
          createdAt: c.createdAt,
          source: "imported" as const,
        })),
    [wordCorrections]
  );

  // Project-root config (spec 036 W3 + ADR-0025). In FS mode, surfaces
  // papia.glossary.json / papia.tm.json / papia.vocabulary.txt from the open
  // folder. Reloads on window focus, plus an explicit `reload()` after
  // lazy-create writes. IDB mode has no project root → all three are null.
  const { glossary: projectGlossary, userWords: projectVocabulary } =
    useProjectConfig(adapter);

  // Merge three userWords sources: per-document IDB userWords (curator-added
  // via the UserWordForm), correction-overlay derivations (WordCorrections),
  // and the project-level `papia.vocabulary.txt` (ADR-0025) when present.
  // Dedup is left to the linter's chokepoint (case-insensitive full-word).
  const allUserWords = useMemo(
    () => [
      ...userWords,
      ...correctionAsUserWords,
      ...(projectVocabulary ?? []),
    ],
    [userWords, correctionAsUserWords, projectVocabulary]
  );

  // Effective glossary: merges global (device-local) + per-bundle entries.
  // Powers the existing CRUD UI (GlossaryManager, badges, exports). Project
  // glossary editing is explicitly out-of-scope for spec 036 (Non-Goals
  // §"Editing glossary/TM from the CLI" — v1 consumes the project file but
  // doesn't write to it), so the CRUD path stays IDB-driven regardless of
  // mode.
  // Note: bundle?.glossary reference is stable across text changes (spread copies by reference)
  // — only changes on glossary CRUD operations, which is the desired behavior.
  const effectiveGlossary = useEffectiveGlossary(bundle?.glossary);

  // Linter-facing glossary. In FS mode with a project file, the file is
  // canonical (ADR-0012 P1); otherwise we fall back to the IDB-merged list.
  // Kept narrow to the linter / suggestions path so the IDB-driven CRUD UI
  // above is unaffected.
  const linterGlossary = useMemo(
    () =>
      resolveEffectiveGlossary({
        mode: storageMode,
        projectGlossary,
        idbEntries: effectiveGlossary,
      }),
    [storageMode, projectGlossary, effectiveGlossary]
  );

  // Refs to editors for external access (scroll-to-position, read selection)
  const sourceEditorRef = useRef<EditorHandle | null>(null);
  const targetEditorRef = useRef<EditorHandle | null>(null);
  // PR #123 fix #3 — observed view-epoch for the target editor. Bumps every
  // time the underlying CM6 `EditorView` is reconstructed (sourceView /
  // lineNumbers / monolingual toggle, etc). Threading it into the four
  // proofread-wiring effect dep arrays below re-attaches bridge / paragraph
  // anchors / active proposals / proposal-effect dispatcher after a
  // remount. Without it, the new view starts with no bridge and the
  // proofread loop silently dies.
  const [targetViewEpoch, setTargetViewEpoch] = useState(0);

  // FS-mode active file path (spec 036 §Active-file routing). In IDB mode,
  // null. In FS mode, mirrors the `?file=` query param if present, else
  // falls back to the bundleId-derived filename for root-level files. Used
  // as the key for session-state, autosave-on-switch, and external-edit
  // detection. Tracked in state so URL changes (via setActiveFile) re-render.
  const [activeFilePath, setActiveFilePath] = useState<string | null>(null);
  // Mirror — used inside captureSessionStateForActive to read the most
  // recent path without triggering re-renders.
  const activeFilePathRef = useRef<string | null>(null);
  activeFilePathRef.current = activeFilePath;

  // Dirty state tracking: snapshot text at last save
  const lastSavedSourceRef = useRef<string>("");
  const lastSavedTargetRef = useRef<string>("");
  // Last committed title — used by `handleTitleCommit` to revert the input
  // to the persisted value when a rename fails (collision, empty slug, etc.).
  // Updated on bundle load and on successful rename.
  const lastCommittedTitleRef = useRef<string>("");
  // Spec 050 follow-up — late-bound hydrate callback used by the load effect.
  // `useProofread()` is declared further down (its other state plumbing must
  // run first) so the load effect can't reach `proofread.hydrate` directly;
  // it reads through this ref, which the late mirror effect keeps current.
  const proofreadHydrateRef = useRef<((review: ReviewRecord) => void) | null>(
    null
  );
  // Bumped after rename succeeds so the FS-mode `<FileTree/>` re-fetches
  // `listFiles()` and shows the new filename without waiting for the
  // window-focus listener.
  const [fileTreeRefreshKey, setFileTreeRefreshKey] = useState(0);
  const [isDirty, setIsDirty] = useState(false);

  // Pending pane removal awaiting user confirmation (when the pane has content).
  const [pendingPaneRemoval, setPendingPaneRemoval] = useState<
    "removeSource" | "removeTarget" | null
  >(null);

  // Pending mode conversion awaiting destructive confirmation. Set only when
  // the user picks `bilingual → monolingual` on a bundle whose `source.text`
  // is non-empty — converting in that direction drops `bundle.source` and
  // can't be undone. See `handleConvertMode` below. This gate lives at the
  // page level (not inside ModeConvertMenu) so both the desktop chip
  // dropdown and the mobile OverflowMenu route through the same flow.
  const [pendingModeConvert, setPendingModeConvert] =
    useState<BundleMode | null>(null);

  // Load bundle list for sidebar
  const refreshBundleList = useCallback(async () => {
    const list = await adapter.listWithPreview();
    setBundles(list);
  }, [adapter]);

  // Load user words from IndexedDB
  const refreshUserWords = useCallback(async () => {
    const words = await UserWordService.getAll();
    setUserWords(words);
  }, []);

  // Load bundle list and user words on mount
  useEffect(() => {
    refreshBundleList();
    refreshUserWords();
  }, [refreshBundleList, refreshUserWords]);

  // Initialize sidebar collapsed state from localStorage
  useEffect(() => {
    setSidebarCollapsedState(getSidebarCollapsed());
  }, []);

  // Load active bundle when ID changes (or when ?file= changes in FS mode).
  //
  // Wave B: in FS mode, `?file=` is authoritative for bundle resolution —
  // we route through `adapter.loadByPath(path)` so nested files load
  // correctly. `getActiveFile()` reads the URL synchronously so the very
  // first effect pass doesn't fire a doomed `load(bundleId)` before the
  // active-file derivation effect propagates state. IDB mode (and FS mode
  // without `?file=`) keeps the legacy `load(id)` path; the IDB toast
  // below clears any stray `?file=` so it doesn't linger between modes.
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const filePathFromUrl = storageMode === "fs" ? getActiveFile() : null;
        const loaded = filePathFromUrl
          ? await adapter.loadByPath(filePathFromUrl)
          : await adapter.load(bundleId);
        if (!loaded) {
          setError(t("documentNotFound"));
          setBundle(null);
        } else {
          // Prune old unnamed versions on load
          const pruned = pruneVersions(loaded);
          if (pruned !== loaded) {
            await adapter.save(pruned);
          }
          setBundle(pruned);
          // Initialize last-saved snapshot
          lastSavedSourceRef.current = pruned.source?.text ?? "";
          lastSavedTargetRef.current = pruned.target?.text ?? "";
          lastCommittedTitleRef.current = pruned.meta.title;
          setIsDirty(false);
          // Restore dialect preference from bundle
          if (pruned.meta.dialect_preference) {
            setVariant(
              pruned.meta.dialect_preference === "barlavento"
                ? "Barlavento"
                : "Sotavento"
            );
          }
          // Spec 058 — restore the proofread review state from the unified
          // `review` record so the "last run X ago" chip and the pending
          // proposal queue survive a refresh / document re-open. No-op when the
          // bundle was never reviewed.
          if (pruned.review) {
            proofreadHydrateRef.current?.(pruned.review);
          }
        }
      } catch (err) {
        console.error("Failed to load bundle:", err);
        setError(t("failedToLoad"));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [bundleId, adapter, storageMode, activeFilePath, t]);

  // Warn before unload when dirty
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  // External-edit detection (spec 036 T-24). Only meaningful in FS mode but
  // safe to mount unconditionally — the hook is inert until checkConflict()
  // is called, and the autosave gate only fires when active.
  const externalEdit = useExternalEditDetection(adapter);

  // Capture cursor + scroll for the currently-active file before switching
  // away. Reads CodeMirror state from targetEditorRef (the canonical FS
  // editing pane — single-pane Kriolu-only is the typical FS-mode shape).
  const captureSessionStateForActive = useCallback(() => {
    const path = activeFilePathRef.current;
    if (!path) return;
    const view = targetEditorRef.current?.getView();
    if (!view) return;
    const cursor = view.state.selection.main.head;
    const scroll = view.scrollDOM.scrollTop;
    captureSessionState(path, { cursor, scroll });
  }, []);

  // Snapshot the previous bundle's session state when bundleId changes. The
  // cleanup closure runs before the new id mounts, so `activeFilePathRef`
  // still points at the file we're navigating away from — the cursor +
  // scroll snapshot lands under the right key for restoreSessionState() to
  // pick up if the user switches back later.
  useEffect(() => {
    return () => {
      captureSessionStateForActive();
    };
  }, [bundleId, captureSessionStateForActive]);

  // Initialize / re-derive activeFilePath when storage mode or bundleId
  // changes. In FS mode prefer the `?file=` deep-link (authoritative). When
  // there is no deep-link we DEFER the path — set it to `null` and let the
  // post-load reconcile effect below derive the real extension from the
  // loaded bundle's `meta.fileExtension`. In IDB mode clear the param so it
  // doesn't linger across mode switches.
  //
  // #110: we must NOT hardcode `<bundleId>.md` here. Doing so makes FS
  // autosave buffer the loaded body under `<bundleId>.md` while the bundle
  // resolves, and the hook's switch-flush then writes that `.md` beside an
  // existing `.mdx` — orphaning the canonical file. Keeping the path `null`
  // until the real extension is known leaves autosave inert in the meantime.
  //
  // Wave B: in IDB mode, surface a one-time toast when the user arrives
  // with a `?file=` deep-link — the FS-only path can't be honored, but the
  // bundle still loads by id so we want to explain the fallback rather
  // than silently dropping the parameter.
  //
  // Deep-link auto-reopen: if the user has previously authorized a folder
  // (saved handle in IDB), `tryAutoReopenOnDeepLink` either silently flips
  // to FS mode (permission still granted) or surfaces a sticky actionable
  // toast offering one-click reopen. Only when there's no saved handle to
  // act on do we fall back to the original explain-and-drop behavior. The
  // mode flip re-runs this effect on the FS branch, which derives
  // activeFilePath from the still-intact `?file=` URL param.
  useEffect(() => {
    if (storageMode === "fs") {
      // Dismiss any leftover auto-reopen prompt: the user activated FS via
      // a different surface (e.g. home-page Reopen) while the toast was open.
      toast.dismiss(AUTO_REOPEN_TOAST_ID);
      const fromUrl = getActiveFile();
      setActiveFilePath(fromUrl ?? null);
      return;
    }
    if (!getActiveFile()) {
      setActiveFilePath(null);
      return;
    }
    let cancelled = false;
    void tryAutoReopenOnDeepLink({
      // No cancelled gate here: the toast click is a user-intent signal
      // we honor even if this effect already tore down (e.g. nav-away then
      // back to a `?file=`-less route). `registerFsAdapter` / `setMode`
      // come from a provider above this route, so calling them post-unmount
      // is safe — they update the global storage context, not editor-local
      // state.
      activateFsMode: ({ fsAdapter, handle }) => {
        registerFsAdapter(fsAdapter);
        void saveDirHandle(handle);
        setMode("fs");
      },
      onPermissionDenied: () => {
        if (cancelled) return;
        clearActiveFile();
        setActiveFilePath(null);
      },
    }).then((outcome) => {
      if (cancelled) return;
      if (outcome === "no-saved-handle") {
        showIdbDeepLinkFallbackToast();
        clearActiveFile();
        setActiveFilePath(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [storageMode, bundleId, registerFsAdapter, setMode]);

  // Capture mtime snapshot when a bundle finishes loading in FS mode. This
  // arms external-edit detection for the next flush. Failures are non-fatal
  // (e.g. nested file via FS mode without sidecar — statFile may not resolve
  // if the bundle was loaded by a different path representation).
  // Deps use `bundle?.meta?.id` (stable per identity-changing load) instead
  // of `bundle` (a fresh object on every keystroke via setBundle), so we
  // don't statFile per-character or race with onAfterWrite's snapshot.
  const bundleIdentity = bundle?.meta?.id ?? null;
  useEffect(() => {
    if (storageMode !== "fs" || !activeFilePath || loading || !bundleIdentity) {
      return;
    }
    let cancelled = false;
    void adapter
      .statFile(activeFilePath)
      .then((stat) => {
        if (cancelled) return;
        externalEdit.captureSnapshot(activeFilePath, stat.mtime);
      })
      .catch(() => {
        // Best-effort — absence of mtime just means "no conflict possible".
      });
    return () => {
      cancelled = true;
    };
  }, [
    storageMode,
    activeFilePath,
    bundleIdentity,
    loading,
    adapter,
    externalEdit,
  ]);

  // #110 reconcile: once a bundle has loaded in FS mode without a `?file=`
  // deep-link, set `activeFilePath` from the bundle's real on-disk extension
  // (`meta.fileExtension`, hydrated by the adapter from the file actually
  // found on disk). This is the single source of truth the autosave path now
  // writes to — so a `.mdx` is never orphaned by a guessed `.md`. The deps are
  // stable across keystrokes (`bundleIdentity` + `loadedExtension`), so this
  // does not re-fire while typing. The equality guard makes it idempotent: the
  // one extra `loadByPath` triggered by `setActiveFile` resolves the same
  // extension and the effect early-returns, so there is no render loop.
  const loadedExtension = bundle?.meta?.fileExtension ?? null;
  useEffect(() => {
    if (storageMode !== "fs" || loading || !bundleIdentity) return;
    if (getActiveFile()) return; // deep-link is authoritative — leave it
    if (!bundleId || !loadedExtension) return;
    const correct = `${bundleId}.${loadedExtension}`;
    if (correct === activeFilePathRef.current) return; // idempotent
    setActiveFilePath(correct);
    // Sync URL so conflict (onBeforeWrite) and stat (onAfterWrite) checks,
    // plus reloads, all resolve the correct extension.
    setActiveFile(correct);
  }, [storageMode, loading, bundleIdentity, loadedExtension, bundleId]);

  // Restore cursor + scroll when a freshly-loaded bundle's editor mounts.
  // We schedule via requestAnimationFrame so CodeMirror has painted the
  // initial selection before we override it; otherwise CM clobbers our
  // restored cursor with its default position.
  useEffect(() => {
    if (!activeFilePath || loading || !bundle) return;
    const snapshot = restoreSessionState(activeFilePath);
    if (!snapshot) return;
    let raf = 0;
    const apply = () => {
      const view = targetEditorRef.current?.getView();
      if (!view) {
        raf = requestAnimationFrame(apply);
        return;
      }
      const docLen = view.state.doc.length;
      const safeCursor = Math.min(Math.max(snapshot.cursor, 0), docLen);
      view.dispatch({
        selection: EditorSelection.cursor(safeCursor),
      });
      view.scrollDOM.scrollTop = snapshot.scroll;
    };
    raf = requestAnimationFrame(apply);
    return () => cancelAnimationFrame(raf);
  }, [activeFilePath, loading, bundle]);

  // Autosave-on-switch for FS mode. The previous file flushes when bundleId
  // changes; idle 500ms debounce takes over for in-place edits. Disabled in
  // IDB mode (existing useAutosave below handles bundle persistence).
  useAutosaveOnSwitch({
    adapter,
    activePath: storageMode === "fs" ? activeFilePath : null,
    content: bundle?.target?.text ?? "",
    enabled: storageMode === "fs" && bundle !== null,
    delay: 500,
    // #110 defense-in-depth: dev-only guard that warns if the write path's
    // extension ever disagrees with the loaded bundle's on-disk extension.
    expectedExtension: bundle?.meta?.fileExtension,
    onBeforeWrite: async (path) => {
      try {
        const { conflict } = await externalEdit.checkConflict(path);
        if (conflict) {
          toast.warning(t("externallyModified", { path }), { duration: 8000 });
          // Mark the path as awaiting an explicit user reload. Subsequent
          // debounce ticks keep returning conflict (and skip the write)
          // until `captureSnapshot` clears the flag — which only happens
          // when the bundle re-loads from disk. This prevents the next
          // tick from silently overwriting the external edits.
          externalEdit.markAwaitingReload(path);
          return false;
        }
        return true;
      } catch {
        // statFile failure (e.g. file not yet on disk) — proceed.
        return true;
      }
    },
    onAfterWrite: async (path) => {
      try {
        const stat = await adapter.statFile(path);
        externalEdit.captureSnapshot(path, stat.mtime);
      } catch {
        // ignore — best-effort
      }
    },
  });

  // Autosave hook - uses interval from settings (0 = disabled)
  const { status: saveStatus, save: triggerSave } = useAutosave({
    data: bundle,
    onSave: async (data) => {
      if (data) {
        await adapter.save(data);
        await refreshBundleList();
        // Update last-saved snapshot to clear dirty state
        lastSavedSourceRef.current = data.source?.text ?? "";
        lastSavedTargetRef.current = data.target?.text ?? "";
        setIsDirty(false);
      }
    },
    enabled:
      bundle !== null && settings.autosaveInterval > 0 && storageMode !== "fs",
    delay: settings.autosaveInterval,
  });

  // ── Open-document state (spec 051, T-17) ─────────────────────────────────
  // One controller call replaces the host's useAnnotations / useSegments /
  // useReviewLog / useVersionHistory / useTMIngestion + the review-event /
  // functional-updater plumbing. The host keeps its own AI wiring
  // (useSuggestions + translateOptions), autosave loop, FS orchestration, and
  // useEffectiveGlossary — so NO `adapters` are passed (the controller's adapter
  // seam serves external embedders; skrebe-web keeps its /api wiring).
  const editorController = useSkrebeController({
    bundle: bundle ?? EMPTY_BUNDLE,
    onBundleChange: (next) => {
      if (typeof next === "function") {
        setBundle((prev) => (prev ? next(prev) : prev));
      } else {
        setBundle(next);
      }
    },
    variant: variantToPreference(variant),
    glossary: linterGlossary,
    tmService: TranslationMemoryService,
    // Surface a silent TM-ingestion skip at the moment of approval, so the
    // user knows their approval was NOT saved to memory (the passive "TM
    // paused" status chip is easy to miss). Stable id de-dupes repeat skips.
    onTMIngestionSkipped: (skip) => {
      toast.warning(t(TM_SKIP_KEYS[skip.reason]), {
        id: "tm-ingestion-skipped",
      });
    },
    linterOptions: {
      userWords: allUserWords, // user words + corrections suppress false positives
      alupecEnabled: settings.alupecEnabled,
      glossaryEnabled: settings.glossaryEnabled,
      strictSpec: settings.strictSpec,
    },
  });

  // Aliases — preserve the binding names the rest of this component already
  // uses so every downstream reference is unchanged.
  const { annotations, checkSummary, isChecking, runChecks } = editorController;
  const segments = editorController.segments;
  const approveSegment = editorController.actions.approveSegment;
  const unapproveSegment = editorController.actions.unapproveSegment;
  const approvedCount = editorController.approvedSegmentCount;
  const totalCount = editorController.totalSegmentCount;
  const getSegmentAtPosition = editorController.getSegmentAtPosition;
  const isTMAligned = editorController.isTMAligned;
  // The controller's onReviewEvent stamps the event into reviewLog AND runs TM
  // ingestion on approved / edited-from-approved — identical to the old
  // handleReviewEvent. Keep the name so existing call sites are unchanged.
  const handleReviewEvent = editorController.actions.onReviewEvent;
  const {
    versions,
    selectedVersionId,
    targetDiff,
    sourceDiff,
    createSnapshot,
    renameVersion,
    restoreVersion,
    deleteVersion,
    selectVersion,
  } = editorController.versionHistory;
  const reviewLogEvents = editorController.reviewLog.events;
  const reviewLogFilter = editorController.reviewLog.filter;
  const setReviewLogFilter = editorController.reviewLog.setFilter;
  const reviewLogStats = editorController.reviewLog.stats;

  // Spec 059 (S12 Step 3, FR-010) - Phase 1 dev-debug readout only. Validates
  // whether real corrections produce recurring single-token swaps at a
  // useful rate before any Phase 2 UI is scoped. No end-user surface, no
  // persistence - deliberately re-computed on demand each time the log grows.
  // Reads `bundle.reviewLog` directly (the raw, unfiltered log), NOT
  // `reviewLogEvents` above - that's `useReviewLog`'s type-filtered,
  // newest-first view for the panel UI, and would silently under-report
  // (e.g. hide all `rejected` events, breaking permanent-suppression
  // visibility) whenever the Review Log filter isn't set to "all".
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const stats = computeCorrectionStats(bundle?.reviewLog ?? [], {
      docId: bundle?.meta?.id,
    });
    if (stats.length > 0) {
      console.table(stats);
    }
  }, [bundle?.reviewLog, bundle?.meta?.id]);

  // Convert glossary and user words to lightweight prompt context types.
  // Suggestion candidates and AI prompt scaffolding share the linter's view of
  // the canonical glossary (project file when present in FS mode, IDB
  // otherwise) — keeps the AI / glossary suggestions aligned with the
  // squiggles the user sees in the editor.
  const glossaryContext = useMemo(
    () => linterGlossary.map(toGlossaryContext),
    [linterGlossary]
  );

  const userWordContext = useMemo(
    () => userWords.map(toUserWordContext),
    [userWords]
  );

  // spec-050 FR-001: derive editor mode for the proofread surface. Explicit
  // `bundle.meta`-adjacent `mode` field wins; absent → derived from `source`
  // emptiness. W1 wires the badge + a `data-bundle-mode` hook on `<main>`;
  // W3/W4 mount the proofread toolbar and rail off that derivation.
  const bundleMode = useMemo(
    () => (bundle ? getBundleMode(bundle) : "bilingual"),
    [bundle]
  );
  const isMonolingual = bundleMode === "monolingual";

  // Spec 050 refactor / W7 §9 — Source view toggle, per-document.
  // Persisted in localStorage keyed on `bundleId` rather than added to the
  // `DocumentBundle` schema: it's a view preference (like which sidebar
  // panel is open), not a content concern, and keeping it out of the
  // bundle keeps `.papia.json` round-trips byte-identical.
  const sourceViewKey = `papia.editor.sourceView.${bundleId}`;
  // Read localStorage during render so navigating A → B picks up B's
  // persisted value on the FIRST paint. A useState(false) + useEffect
  // would leave the previous doc's value in place for one render,
  // causing a visible flash and an extra Editor (CM6) remount.
  // Uses the React "adjust state during render" pattern (see
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes)
  // because Next.js reuses this component across `[id]` route changes.
  const readSourceViewPref = (key: string): boolean => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(key) === "1";
    } catch {
      return false;
    }
  };
  const [sourceView, setSourceView] = useState<boolean>(() =>
    readSourceViewPref(sourceViewKey)
  );
  const [trackedSourceViewKey, setTrackedSourceViewKey] =
    useState(sourceViewKey);
  if (trackedSourceViewKey !== sourceViewKey) {
    setTrackedSourceViewKey(sourceViewKey);
    setSourceView(readSourceViewPref(sourceViewKey));
  }
  const toggleSourceView = useCallback(() => {
    setSourceView((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(sourceViewKey, next ? "1" : "0");
      } catch {
        /* best-effort persistence */
      }
      return next;
    });
  }, [sourceViewKey]);

  // spec-050 W3 — proofread review state. Register + skipStyle are per-run
  // (NOT persisted to Dexie / localStorage — FR-005). The reducer in
  // `useProofread` owns proposal state and the phase machine.
  const [proofreadRegister, setProofreadRegister] =
    useState<ProofreadRegister>("neutral");
  const [proofreadSkipStyle, setProofreadSkipStyle] = useState(false);
  const proofread = useProofread();
  // KG Alternatives popover — CM6 keymap hands off to React via the bridge.
  const alternatives = useAlternativesPopover();
  // Spec 050 follow-up — keep the load-time ref pointing at the live
  // `hydrate` callback so the bundle-load effect (declared further up) can
  // restore the persisted snapshot once the async load resolves.
  useEffect(() => {
    proofreadHydrateRef.current = proofread.hydrate;
  }, [proofread.hydrate]);

  // Spec 058 — mirror the proofread reducer into the bundle's unified `review`
  // record so the IDB autosave path naturally writes `DocumentBundle.review` on
  // every reducer transition (accept / ignore / new run). `serializeForPersistence`
  // is fed the current `bundle.review` so non-proofread units (bilingual
  // `reviewed`, T-09) are preserved; `proofreadSnapshotsEqual` breaks the
  // `setBundle → bundle changes → effect re-runs` cycle by short-circuiting when
  // the record already matches. FS mode: the dedicated `useAutosaveOnSwitch`
  // path writes content only, not the sidecar, so review persistence stays
  // IDB-only (spec Non-Goals — FS-mode review persistence is a follow-up).
  useEffect(() => {
    if (!bundle) return;
    const snapshot = serializeForPersistence(proofread.state, bundle.review);
    if (proofreadSnapshotsEqual(bundle.review, snapshot)) return;
    setBundle({ ...bundle, review: snapshot });
  }, [proofread.state, bundle]);

  // Activity-bar / mobile-tab badge: count only ACTIONABLE proposals.
  // The reducer keeps applied/ignored/outdated entries in `state.proposals`
  // for audit history, so the dict size never shrinks on accept/reject —
  // derive the badge from `pendingIds` (already filtered by status).
  const proofreadProposalCount = proofread.pendingIds.length;
  const proofreadHasProposals = proofreadProposalCount > 0;
  const proofreadIsBusy =
    proofread.state.phase === "fetching" ||
    proofread.state.phase === "applying";
  // PR #123 follow-up #14: distinguishes the "never ran" empty state (Run
  // CTA inside the rail/sheet) from the "ran, all clean" copy ("All set").
  const proofreadHasRun = proofread.state.lastRunAt !== null;

  // spec-049 FR-005/FR-006: opt-in dictionary translation context.
  // `useDictionaryContext` returns `null` before the first emit AND an empty
  // array when no collections are enabled. Both cases must be sent as
  // `dictionary: undefined` (i.e. the key MUST be absent from the request)
  // so the prompt builder stays byte-for-byte identical to the no-dictionary
  // baseline (Risk 7 — prompt-cache invariance).
  const dictionaryContextSnapshot = useDictionaryContext();
  const dictionaryContext = useMemo(
    () =>
      dictionaryContextSnapshot && dictionaryContextSnapshot.length > 0
        ? dictionaryContextSnapshot
        : undefined,
    [dictionaryContextSnapshot]
  );

  // Suggestion candidates (ALUPEC, glossary, AI)
  const {
    getCandidates,
    requestAISuggestions,
    isLoading: isSuggestionLoading,
    hasFetchedAI,
  } = useSuggestions({
    annotations,
    sourceText: bundle?.source?.text ?? "",
    targetText: bundle?.target?.text ?? "",
    variant,
    provider: settings.aiProvider,
    modelId: settings.aiModel,
    glossary: glossaryContext,
    userWords: userWordContext,
  });
  // The lint hover tooltip is CodeMirror DOM; its copy reaches it by bridge.
  useLintTooltipLabels();
  // So do the glossary tooltip, glossary autocomplete, and TM gutter.
  useEditorExtensionLabels();

  // Handlers
  // W7 §10b — mode must be chosen explicitly at creation time via the
  // StartChooser on Home (`/skrebe`; `/` is the marketing landing page).
  // Bouncing the sidebar `+ New` there keeps a single creation funnel;
  // silently calling `adapter.create()` here would drop the bundle into
  // monolingual mode without the chooser.
  const handleNewBundle = () => {
    router.push("/skrebe");
  };

  const handleSelectBundle = (id: string) => {
    setIsSidebarDrawerOpen(false);
    router.push(`/editor/${id}`);
  };

  // FS-mode FileTree click. Captures session state for the previous file,
  // then navigates to the new bundle. Wave B: root and nested files share
  // the same navigation path — the bundleId-keyed load effect resolves via
  // `loadByPath()` whenever `?file=` is present, so the route segment is
  // just the basename and the path lives in `?file=`. This fixes the prior
  // silent-data-divergence bug where a nested click only updated `?file=`
  // (leaving `bundleId` pointing at the wrong bundle's metadata).
  const handleSelectFile = useCallback(
    (path: string) => {
      captureSessionStateForActive();
      const leaf = path.split("/").pop() ?? path;
      const newId = leaf.replace(/\.(md|mdx)$/i, "");
      setActiveFile(path);
      setActiveFilePath(path);
      if (newId !== bundleId || path.includes("/")) {
        setIsSidebarDrawerOpen(false);
        router.push(buildSkrebeEditorPath({ filePath: path }));
      }
    },
    [captureSessionStateForActive, bundleId, router]
  );

  const handleGoHome = () => {
    router.push("/skrebe");
  };

  const handleSaveWithSnapshot = useCallback(() => {
    createSnapshot();
    triggerSave();
  }, [createSnapshot, triggerSave]);

  const handleExport = () => {
    if (!bundle) return;
    try {
      exportMarkdown(bundle);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("exportFailed"));
    }
  };

  const handleTitleChange = (title: string) => {
    if (bundle) {
      setBundle({
        ...bundle,
        meta: { ...bundle.meta, title },
      });
    }
  };

  /**
   * Commit a title edit (blur or Enter). Triggers `adapter.rename()` which
   * updates the bundle id (slug-derived) and the on-disk filename in FS
   * mode, then navigates the URL so the route segment matches the new id.
   * Reverts the input on failure (collision, empty slug) and surfaces a
   * toast — the local-only `handleTitleChange` mutation is what the user
   * sees mid-edit, so we restore from `lastCommittedTitleRef`.
   */
  const handleTitleCommit = useCallback(
    async (rawTitle: string) => {
      if (!bundle) return;
      const trimmed = rawTitle.trim();
      const previous = lastCommittedTitleRef.current;
      if (trimmed === previous) return;

      const revertTitle = (): void => {
        setBundle((prev) =>
          prev ? { ...prev, meta: { ...prev.meta, title: previous } } : prev
        );
      };

      if (!trimmed) {
        revertTitle();
        toast.error(t("titleEmpty"));
        return;
      }

      try {
        // Wave B: pass `meta.path` through so nested bundles rename within
        // their containing directory rather than touching the workspace root.
        const { newId, newPath } = await adapter.rename(
          bundle.meta.id,
          trimmed,
          bundle.meta.path ? { path: bundle.meta.path } : undefined
        );
        lastCommittedTitleRef.current = trimmed;
        setFileTreeRefreshKey((n) => n + 1);

        // Same-id outcome (e.g. case-only edit, or already-slugified title):
        // just sync the in-memory bundle. No URL change needed.
        if (newId === bundle.meta.id) {
          setBundle((prev) =>
            prev ? { ...prev, meta: { ...prev.meta, title: trimmed } } : prev
          );
          return;
        }

        // Id changed — navigate so the route segment matches the new id.
        // `router.replace` avoids polluting history; the bundleId-keyed
        // load effect re-fetches the (just-saved) bundle on the new URL.
        if (newPath) {
          setActiveFile(newPath);
          router.replace(buildSkrebeEditorPath({ filePath: newPath }));
        } else {
          router.replace(`/editor/${encodeURIComponent(newId)}`);
        }
      } catch (err) {
        revertTitle();
        if (err instanceof FileExistsError) {
          toast.error(t("fileExists", { name: err.id }));
        } else if (
          err instanceof Error &&
          err.message.toLowerCase().includes("empty slug")
        ) {
          toast.error(t("titleNoUsableChars"));
        } else {
          toast.error(err instanceof Error ? err.message : t("renameFailed"));
        }
      }
    },
    [bundle, adapter, router, t]
  );

  const handleSourceChange = useCallback((text: string) => {
    setBundle((prev) => {
      if (!prev) return prev;
      return { ...prev, source: { ...prev.source, text } };
    });
    setIsDirty(true);
  }, []);

  const handleTargetChange = useCallback((text: string) => {
    setBundle((prev) => {
      if (!prev) return prev;
      return { ...prev, target: { ...prev.target, text } };
    });
    setIsDirty(true);
  }, []);

  const applyPaneToggle = useCallback((action: PaneToggleAction) => {
    setBundle((prev) => {
      if (!prev) return prev;
      const next: DocumentBundle = { ...prev };
      const meta = { ...prev.meta };
      switch (action) {
        case "addSource":
          next.source = { text: "" };
          meta.sourceLanguage = LANGUAGE.ENGLISH;
          break;
        case "addTarget":
          next.target = { text: "" };
          meta.targetLanguage = LANGUAGE.KRIOLU;
          break;
        case "removeSource":
          delete next.source;
          delete meta.sourceLanguage;
          break;
        case "removeTarget":
          delete next.target;
          delete meta.targetLanguage;
          break;
      }
      next.meta = meta;
      return next;
    });
    setIsDirty(true);
  }, []);

  /**
   * Commits a mode conversion immediately, with no confirmation. Internal
   * helper used by `handleConvertMode` (non-destructive path) and the
   * page-level destructive `ConfirmDialog` (post-confirm). Autosave
   * persists the change via the existing IDB effect.
   */
  const commitConvertMode = useCallback((target: BundleMode) => {
    setBundle((prev) => {
      if (!prev) return prev;
      if (target === "monolingual") {
        const { source: _drop, ...rest } = prev;
        const meta = { ...prev.meta };
        delete meta.sourceLanguage;
        return { ...rest, meta, mode: "monolingual" } as DocumentBundle;
      }
      // mono → bilingual: seed an empty source pane so SplitView mounts.
      return {
        ...prev,
        mode: "bilingual",
        source: prev.source ?? { text: "" },
        meta: {
          ...prev.meta,
          sourceLanguage: prev.meta.sourceLanguage ?? LANGUAGE.ENGLISH,
        },
      };
    });
    setIsDirty(true);
  }, []);

  /**
   * Spec 2026-06-03 D2 — converts the open bundle between monolingual
   * and bilingual modes. Wired into `<Header onConvertMode>` only when
   * `storageMode === "idb"`; FS bundles are monolingual-only on disk
   * (ADR-0023) and the chip stays static.
   *
   * Destructive bilingual → monolingual confirmation is owned by THIS
   * handler (lifted out of `ModeConvertMenu` in the 2026-06-03 mobile-
   * parity follow-up so the mobile `OverflowMenu`'s Convert action
   * routes through the same gate). If the user is converting to
   * monolingual AND `bundle.source.text` is non-empty, we stash the
   * target in `pendingModeConvert` and open the page-level
   * `ConfirmDialog`; otherwise we commit immediately.
   */
  const handleConvertMode = useCallback(
    (target: BundleMode) => {
      if (pendingModeConvert) return;
      if (
        target === "monolingual" &&
        bundle?.source?.text &&
        bundle.source.text.trim().length > 0
      ) {
        setPendingModeConvert("monolingual");
        return;
      }
      commitConvertMode(target);
    },
    [bundle, commitConvertMode, pendingModeConvert]
  );

  const handleTogglePane = useCallback(
    (action: PaneToggleAction) => {
      if (!bundle) return;
      // Confirm before discarding non-empty content; otherwise apply directly.
      if (action === "removeSource" || action === "removeTarget") {
        const text =
          action === "removeSource" ? bundle.source?.text : bundle.target?.text;
        if (text && text.trim().length > 0) {
          setPendingPaneRemoval(action);
          return;
        }
      }
      applyPaneToggle(action);
    },
    [bundle, applyPaneToggle]
  );

  const handleVariantChange = useCallback((v: Variant) => {
    setVariant(v);
    setBundle((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        meta: { ...prev.meta, dialect_preference: variantToPreference(v) },
      };
    });
  }, []);

  // Segment + TM ingestion + review-event state now live in `editorController`
  // (spec 051, T-17). `segments`, `approveSegment`, `unapproveSegment`,
  // `approvedCount`, `totalCount`, `getSegmentAtPosition`, `isTMAligned`, and
  // `handleReviewEvent` are aliased from it above. The controller's
  // `unapproveSegment` performs the TM cleanup the old keyboard path did.

  // Compute segment decoration data for the editor
  const segmentData = useMemo<SegmentDecoration[]>(
    () =>
      segments.map((s) => ({
        start: s.start,
        end: s.end,
        status: s.status ?? "draft",
      })),
    [segments]
  );

  // Apply a suggestion candidate to the editor and log a review event
  const handleApplyCandidate = useCallback(
    (annotation: Annotation, candidate: SuggestionCandidate) => {
      const view = targetEditorRef.current?.getView();
      if (!view) return;

      const applied = applyCandidateInEditor(view, annotation, candidate.text);
      if (applied) {
        handleReviewEvent({
          type: "accepted",
          data: {
            ruleId: annotation.rule_id,
            original:
              annotation.data?.found ??
              view.state.doc.sliceString(
                annotation.range.start,
                annotation.range.end
              ),
            replacement: candidate.text,
            source: candidate.source,
          },
        });
      }
    },
    [handleReviewEvent]
  );

  // Apply the primary fix (from annotation.data.expected) and log a review event
  const handleApplyPrimaryFix = useCallback(
    (annotation: Annotation) => {
      if (!annotation.data?.expected) return;
      const source: SuggestionCandidate["source"] =
        annotation.type === "glossary" ? "glossary" : "alupec";
      handleApplyCandidate(annotation, {
        text: annotation.data.expected,
        source,
      });
    },
    [handleApplyCandidate]
  );

  // Wire suggestionBridge to React callbacks
  useEffect(() => {
    suggestionBridge.applyCandidate = handleApplyCandidate;
    suggestionBridge.applyPrimaryFix = handleApplyPrimaryFix;
    suggestionBridge.addToWordList = async (word: string) => {
      await UserWordService.create({ word });
      await refreshUserWords();
      toast.success(t("wordAdded", { word }));
    };
  }, [handleApplyCandidate, handleApplyPrimaryFix, refreshUserWords, t]);

  // Glossary CRUD handlers
  const handleGlossaryAdd = useCallback(
    (initialSource?: string, initialTarget?: string) => {
      setGlossaryFormEntry(undefined);
      setGlossaryFormInitialSource(initialSource);
      setGlossaryFormInitialTarget(initialTarget);
      setIsGlossaryFormOpen(true);
    },
    []
  );

  const handleAddToGlossary = useCallback(
    (side: "source" | "target", selection: string) => {
      const value = selection || undefined;
      handleGlossaryAdd(
        side === "source" ? value : undefined,
        side === "target" ? value : undefined
      );
      setActiveRightPanel("glossary");
    },
    [handleGlossaryAdd]
  );

  const handleGlossaryEdit = useCallback((entry: GlossaryEntry) => {
    setGlossaryFormEntry(entry);
    setIsGlossaryFormOpen(true);
  }, []);

  const handleGlossarySave = useCallback((entry: GlossaryEntry) => {
    setBundle((prev) => {
      if (!prev) return prev;
      const existing = prev.glossary?.find((e) => e.id === entry.id);
      const newGlossary = existing
        ? (prev.glossary ?? []).map((e) => (e.id === entry.id ? entry : e))
        : [...(prev.glossary ?? []), entry];
      return { ...prev, glossary: newGlossary };
    });
    setIsGlossaryFormOpen(false);
    setGlossaryFormEntry(undefined);
  }, []);

  const handleGlobalGlossarySave = useCallback(
    async (entry: GlossaryEntry) => {
      const existing = effectiveGlossary.find(
        (e) =>
          e.id === entry.id && "_origin" in e && e._origin.kind === "global"
      );
      if (existing) {
        await GlobalGlossaryService.update(entry.id, entry);
      } else {
        await GlobalGlossaryService.create(entry);
      }
      setIsGlossaryFormOpen(false);
      setGlossaryFormEntry(undefined);
    },
    [effectiveGlossary]
  );

  const handleScopedGlossarySave = useCallback(
    async (entry: GlossaryEntry, scope: GlossaryScope) => {
      // Detect if scope changed from current origin (for edit mode)
      const existingEntry = effectiveGlossary.find((e) => e.id === entry.id);
      const currentOrigin: GlossaryScope | undefined =
        existingEntry && "_origin" in existingEntry
          ? existingEntry._origin.kind === "global"
            ? "global"
            : existingEntry._origin.kind === "bundle"
              ? "bundle"
              : undefined
          : undefined;

      // If scope changed, delete from old location first
      if (currentOrigin && currentOrigin !== scope) {
        if (currentOrigin === "global") {
          await GlobalGlossaryService.delete(entry.id);
        } else {
          setBundle((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              glossary: (prev.glossary ?? []).filter((e) => e.id !== entry.id),
            };
          });
        }
      }

      // Save to the correct location
      if (scope === "global") {
        await handleGlobalGlossarySave(entry);
      } else {
        handleGlossarySave(entry);
      }
    },
    [effectiveGlossary, handleGlobalGlossarySave, handleGlossarySave]
  );

  const handleGlossaryDelete = useCallback(
    async (entryId: string) => {
      // Check if this is a global entry
      const isGlobal = effectiveGlossary.find(
        (e) => e.id === entryId && "_origin" in e && e._origin.kind === "global"
      );
      if (isGlobal) {
        await GlobalGlossaryService.delete(entryId);
      } else {
        setBundle((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            glossary: (prev.glossary ?? []).filter((e) => e.id !== entryId),
          };
        });
      }
    },
    [effectiveGlossary]
  );

  // Inline "Add to dictionary" handler for ALUPEC annotations
  const handleAddToWordList = useCallback(
    async (annotation: Annotation) => {
      const word = dictionaryWord(annotation.data);
      if (!word) return;
      await UserWordService.create({ word });
      await refreshUserWords();
      toast.success(t("wordAdded", { word }));
    },
    [refreshUserWords, t]
  );

  // User word list CRUD handlers (global, persisted in IndexedDB)
  const handleUserWordAdd = useCallback((initialWord?: string) => {
    setUserWordFormEntry(undefined);
    setUserWordInitialText(initialWord);
    setIsUserWordFormOpen(true);
  }, []);

  const handleUserWordEdit = useCallback((word: UserWord) => {
    setUserWordFormEntry(word);
    setUserWordInitialText(undefined);
    setIsUserWordFormOpen(true);
  }, []);

  const handleUserWordSave = useCallback(
    async (word: UserWord) => {
      const existing = userWords.find((w) => w.id === word.id);
      if (existing) {
        await UserWordService.update(word.id, word);
      } else {
        await UserWordService.create(word);
      }
      await refreshUserWords();
      setIsUserWordFormOpen(false);
      setUserWordFormEntry(undefined);
      setUserWordInitialText(undefined);
    },
    [userWords, refreshUserWords]
  );

  /**
   * Spec 052 W3/T-18 adapter: translate the unified `WordEntryModal`
   * payload into the legacy `UserWord` shape so `handleUserWordSave`
   * keeps owning the write path. `UserWordService` now thunks to
   * `db.collectionEntries` under the hood (see `lib/storage/user-words.ts`),
   * so writes land in the canonical "My words" collection per FR-004.
   */
  const handleAddWord = useCallback(
    async (submission: WordEntrySubmission) => {
      if (submission.mode === "suggest-fix") return;
      const base: UserWord = {
        id: submission.mode === "edit" ? submission.entryId : nanoid(),
        word: submission.word,
        english: submission.english || undefined,
        pos: submission.pos || undefined,
        dialect: submission.dialect,
        example: submission.example,
        source: userWordFormEntry?.source ?? "user",
        createdAt: userWordFormEntry?.createdAt ?? new Date().toISOString(),
        notes: userWordFormEntry?.notes,
        flags: userWordFormEntry?.flags,
      };
      await handleUserWordSave(base);
    },
    [handleUserWordSave, userWordFormEntry]
  );

  const handleUserWordDelete = useCallback(
    async (wordId: string) => {
      await UserWordService.delete(wordId);
      await refreshUserWords();
    },
    [refreshUserWords]
  );

  // Glossary import/export handlers
  const handleGlossaryImport = useCallback(() => {
    setIsImportScopeDialogOpen(true);
  }, []);

  const handleImportWithScope = useCallback(
    (scope: GlossaryScope) => {
      setIsImportScopeDialogOpen(false);
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".csv,.json";
      input.onchange = async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;
        setIsImportingGlossary(true);
        try {
          const { importGlossaryCSV, importGlossaryJSON } =
            await import("@/lib/storage/glossary-io");
          const text = await file.text();
          const entries = file.name.endsWith(".json")
            ? importGlossaryJSON(text)
            : importGlossaryCSV(text);
          let addedCount = 0;

          if (scope === "global") {
            const existing = await GlobalGlossaryService.getAll();
            const existingKeys = new Set(
              existing.map((e) => e.source.toLowerCase())
            );
            const newEntries = entries.filter(
              (e) => !existingKeys.has(e.source.toLowerCase())
            );
            addedCount = newEntries.length;
            if (newEntries.length > 0) {
              await GlobalGlossaryService.bulkCreate(newEntries);
            }
          } else {
            const existing = bundle?.glossary ?? [];
            const existingKeys = new Set(
              existing.map((e) => e.source.toLowerCase())
            );
            const newEntries = entries.filter(
              (e) => !existingKeys.has(e.source.toLowerCase())
            );
            addedCount = newEntries.length;
            if (newEntries.length > 0) {
              setBundle((prev) => {
                if (!prev) return prev;
                return {
                  ...prev,
                  glossary: [...(prev.glossary ?? []), ...newEntries],
                };
              });
            }
          }

          const skipped = entries.length - addedCount;
          // One ICU message rather than a base string with a scope suffix and a
          // "(N duplicates skipped)" fragment appended (T-10). The old form had
          // two inline plural ternaries and assumed English word order for all
          // three parts.
          toast.success(
            t("importedGlossary", {
              count: addedCount,
              scope,
              skipped,
            })
          );
        } catch (err) {
          toast.error(
            t("importGlossaryFailed", {
              message: err instanceof Error ? err.message : t("unknownError"),
            })
          );
        } finally {
          setIsImportingGlossary(false);
        }
      };
      input.click();
    },
    [bundle, t]
  );

  const handleGlossaryExport = useCallback(async () => {
    if (!bundle) return;
    const { exportGlossaryCSV } = await import("@/lib/storage/glossary-io");
    // Export all visible entries (global + bundle), stripping transient _origin field
    const entriesToExport = effectiveGlossary.map((entry) => {
      const { _origin, ...rest } = entry;
      return rest;
    });
    const csv = exportGlossaryCSV(entriesToExport);
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${bundle.meta.title || "glossary"}.glossary.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [bundle, effectiveGlossary]);

  // User word list import/export handlers
  const handleUserWordImport = useCallback(async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      setIsImportingWordList(true);
      try {
        const text = await file.text();
        const count = await UserWordService.importJSON(text);
        await refreshUserWords();
        toast.success(t("importedWords", { count }));
      } catch (err) {
        toast.error(
          t("importDictionaryFailed", {
            message: err instanceof Error ? err.message : t("unknownError"),
          })
        );
      } finally {
        setIsImportingWordList(false);
      }
    };
    input.click();
  }, [refreshUserWords, t]);

  const handleUserWordExport = useCallback(async () => {
    const json = await UserWordService.exportJSON();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "skrebe-wordlist.json";
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  // Sidebar collapse toggle
  const toggleSidebar = useCallback(() => {
    setSidebarCollapsedState((prev) => {
      const newValue = !prev;
      setSidebarCollapsed(newValue);
      return newValue;
    });
  }, []);

  // Dual-pane is ≥1440px only — drop the secondary if the window narrows.
  useEffect(() => {
    if (!isWide && secondaryPanel !== null) setSecondaryPanel(null);
  }, [isWide, secondaryPanel]);

  // Panel toggle factory — each panel toggles itself or collapses if already open
  const togglePanel = useCallback(
    (panel: Exclude<RightPanel, "none">) =>
      setActiveRightPanel((prev) => {
        if (prev === panel) {
          // Closing the active primary → promote a real secondary, else close.
          const promoted = promoteOnPrimaryClose(secondaryPanel);
          setSecondaryPanel(promoted.secondary);
          return promoted.primary;
        }
        // Switching primary → keep the secondary only if still a valid pair.
        setSecondaryPanel((sec) => reconcileSecondary(panel, sec));
        return panel;
      }),
    [secondaryPanel]
  );

  const handleToggleSplit = useCallback(() => {
    setSecondaryPanel((sec) => toggleSplit(sec));
  }, []);

  const handlePickCompanion = useCallback((companion: PanelKey) => {
    setSecondaryPanel(companion);
  }, []);

  const handleCloseSecondary = useCallback(() => {
    setSecondaryPanel(null);
  }, []);
  const toggleIssuesPanel = useCallback(
    () => togglePanel("issues"),
    [togglePanel]
  );

  /**
   * UX-007 (`P1-4`) — the user closed Issues, so stop opening it for them.
   * A ref, not state: nothing renders from it, and a re-render on dismissal
   * would be pure noise. Per-tab and in-memory by design — a reload is a
   * fresh start.
   */
  const issuesAutoOpenSuppressedRef = useRef(false);

  /**
   * The panel toggle the *user* drives (rail, mobile tab bar, panel close
   * buttons). Closing Issues here is a dismissal and disarms the auto-open.
   *
   * Deliberately NOT the same handler as `toggleIssuesPanel`: that one is also
   * called programmatically to get the mobile Issues sheet out of the way
   * before a proofread CTA fires. Routing that through here would let the app
   * silently suppress a feature on the user's behalf.
   */
  const handleTogglePanel = useCallback(
    (panel: Exclude<RightPanel, "none">) => {
      if (panel === "issues" && activeRightPanel === "issues") {
        issuesAutoOpenSuppressedRef.current = true;
      }
      togglePanel(panel);
    },
    [activeRightPanel, togglePanel]
  );

  const dismissIssuesPanel = useCallback(
    () => handleTogglePanel("issues"),
    [handleTogglePanel]
  );

  /**
   * Bring a panel on screen without disturbing a layout that already shows it.
   *
   * Every automatic "open this panel for the user" path must go through here.
   * Writing `setActiveRightPanel(panel)` directly skips `reconcileSecondary`
   * and leaves an invalid pair behind — most visibly the same panel rendered
   * twice, side by side, when it was already docked as the secondary.
   */
  const revealPanel = useCallback(
    (panel: PanelKey) => {
      if (isPanelVisible(panel, activeRightPanel, secondaryPanel)) return;
      setSecondaryPanel((sec) => reconcileSecondary(panel, sec));
      setActiveRightPanel(panel);
    },
    [activeRightPanel, secondaryPanel]
  );

  /**
   * UX-007 (`P1-4`) — "Check my Kriolu" used to produce a badge on the button,
   * a badge on an unlabeled rail icon, and a squiggly underline. No panel. The
   * one feature that makes Skrebe more than a text box was one click away and
   * invisible.
   *
   * Only runs the user asked for may open the panel. `useAnnotations` also
   * auto-runs `runChecks` on a 300ms debounce over source and target, so
   * reacting to every completed run would fling the panel open mid-sentence.
   * `explicitCheckPendingRef` is that gate; `resolveCheckCompletion` holds the
   * rest of the decision and is unit-tested.
   */
  const explicitCheckPendingRef = useRef(false);
  const wasCheckingRef = useRef(false);

  const handleRunChecks = useCallback(() => {
    explicitCheckPendingRef.current = true;
    runChecks();
  }, [runChecks]);

  useEffect(() => {
    const wasChecking = wasCheckingRef.current;
    wasCheckingRef.current = isChecking;

    // Only the checking → done edge.
    if (!wasChecking || isChecking) return;

    // Consume the "the user asked for this" flag and hand it over rather than
    // gating on it here: `resolveCheckCompletion` documents that flag as its
    // reason to exist, and one owner means the two cannot disagree.
    const explicit = explicitCheckPendingRef.current;
    explicitCheckPendingRef.current = false;

    // `runChecksInternal` sets the summary and clears `isChecking` in one
    // synchronous block, so React has batched them — the summary read here is
    // this run's, not the previous one's.
    const outcome = resolveCheckCompletion({
      explicit,
      totalFindings: checkSummary?.total ?? null,
      activePanel: activeRightPanel,
      secondaryPanel,
      suppressed: issuesAutoOpenSuppressedRef.current,
    });

    if (outcome === "open-issues") {
      revealPanel("issues");
    } else if (outcome === "confirm-clean") {
      toast.success(t("noIssuesFound"));
    }
  }, [
    isChecking,
    checkSummary,
    activeRightPanel,
    secondaryPanel,
    revealPanel,
    t,
  ]);

  // Spec 050 refactor / W5 — Proofread takes the Issues activity-bar slot in
  // monolingual mode. The toggle is symmetric (open/close/swap from another
  // panel) like the other factories.
  const toggleProofreadPanel = useCallback(
    () => togglePanel("proofread"),
    [togglePanel]
  );
  const toggleHistoryPanel = useCallback(
    () => togglePanel("history"),
    [togglePanel]
  );
  const toggleGlossaryPanel = useCallback(
    () => togglePanel("glossary"),
    [togglePanel]
  );
  const toggleWordListPanel = useCallback(
    () => togglePanel("wordlist"),
    [togglePanel]
  );
  const toggleReviewLogPanel = useCallback(
    () => togglePanel("reviewlog"),
    [togglePanel]
  );
  const toggleTMPanel = useCallback(() => togglePanel("tm"), [togglePanel]);

  // The TM panel follows the target cursor only while it is visible (docked,
  // beside, or in the mobile sheet) — keeps caret movement from re-rendering
  // the editor host when TM is closed.
  const isTMVisible = isTMExpanded || isTMVisibleAsSecondary;

  // Seed the cursor when the panel opens so Region 1 has context before the
  // first caret move.
  useEffect(() => {
    if (!isTMVisible) return;
    const view = targetEditorRef.current?.getView();
    if (view) setTMCursor(view.state.selection.main.head);
  }, [isTMVisible]);

  /**
   * "Matches for this paragraph" context (bilingual only). Resolves the target
   * paragraph at the cursor via the controller's segment model, maps 1:1 to the
   * parallel source paragraph (`deriveSegments` — the same split TM ingestion
   * uses), and looks the normalized source up in the store. `null` source →
   * panel hides Region 1.
   */
  // Parse the source into paragraphs once per source change — `tmMatchContext`
  // re-runs on every cursor move, so re-deriving here would re-parse the whole
  // source document on each keystroke.
  const tmSourceParas = useMemo(
    () => deriveSegments(bundle?.source?.text ?? ""),
    [bundle?.source?.text]
  );

  const tmMatchContext = useMemo(() => {
    if (bundleMode !== "bilingual") {
      return {
        paragraphIndex: null,
        sourceContext: null,
        matches: [],
        hasText: false,
      };
    }
    const seg = getSegmentAtPosition(tmCursor);
    if (!seg) {
      return {
        paragraphIndex: null,
        sourceContext: null,
        matches: [],
        hasText: false,
      };
    }
    const sourceContext = tmSourceParas[seg.paragraphIndex]?.text ?? null;
    const matches = sourceContext
      ? tmLookup(normalizeTMKey(sourceContext), tmEntries, { maxResults: 4 })
      : [];
    return {
      paragraphIndex: seg.paragraphIndex + 1,
      sourceContext,
      matches,
      hasText: (seg.text ?? "").trim().length > 0,
    };
  }, [bundleMode, tmCursor, getSegmentAtPosition, tmSourceParas, tmEntries]);

  /**
   * Insert a stored target into the active target paragraph (FR-006). Replaces
   * the `deriveSegments` paragraph at the cursor; for a blank target line (no
   * paragraph) falls back to replacing the cursor's line. The panel guards the
   * non-empty case with its confirm-replace dialog via `activeTargetHasText`.
   */
  const handleInsertFromMemory = useCallback(
    (entry: TMEntry) => {
      const view = targetEditorRef.current?.getView();
      if (!view) return;
      // Target the offset the panel rendered against (`tmCursor`) — kept in
      // sync with the live caret by the selection listener while TM is visible
      // — so the insert lands in the same paragraph whose matches + confirm
      // guard were shown, even if the caret moved between render and click.
      const cursor = Math.min(tmCursor, view.state.doc.length);
      const replaced = replaceParagraphAtOffset(
        view,
        cursor,
        entry.targetText,
        {
          userEvent: "tm.insert",
        }
      );
      if (!replaced) {
        const line = view.state.doc.lineAt(cursor);
        view.dispatch({
          changes: { from: line.from, to: line.to, insert: entry.targetText },
          userEvent: "tm.insert",
        });
      }
      view.focus();
    },
    [tmCursor]
  );

  // Dismiss an annotation and log a 'rejected' review event
  const handleDismissAnnotation = useCallback(
    (annotation: Annotation) => {
      handleReviewEvent({
        type: "rejected",
        data: {
          ruleId: annotation.rule_id,
          message: annotation.message,
        },
      });
    },
    [handleReviewEvent]
  );

  // Navigate to a specific annotation in the editor (T034)
  const handleNavigateToIssue = useCallback(
    (annotation: Annotation) => {
      const view = targetEditorRef.current?.getView();
      if (!view) return;

      const { start, end } = annotation.range;

      // Document-level sentinel: scroll to start of document
      const effectiveStart = start === 0 && end === 0 ? 0 : start;
      const effectiveEnd = start === 0 && end === 0 ? 0 : end;

      // Validate range is within document bounds
      if (effectiveStart < 0 || effectiveEnd > view.state.doc.length) return;

      // Select the text and scroll it into view
      view.dispatch({
        selection: EditorSelection.range(effectiveStart, effectiveEnd),
        effects: CMEditorView.scrollIntoView(
          EditorSelection.range(effectiveStart, effectiveEnd),
          {
            y: "center",
          }
        ),
      });

      // Focus the editor
      view.focus();

      // Update active annotation
      setActiveAnnotationId(annotation.id);

      // Update current index for F8 navigation
      const index = annotations.findIndex((a) => a.id === annotation.id);
      if (index !== -1) {
        setCurrentIssueIndex(index);
      }
    },
    [annotations]
  );

  // Navigate to next/previous issue (T036)
  const navigateToNextIssue = useCallback(() => {
    if (annotations.length === 0) return;

    const nextIndex =
      currentIssueIndex < annotations.length - 1 ? currentIssueIndex + 1 : 0; // Wrap around to beginning

    const annotation = annotations[nextIndex];
    if (annotation) {
      handleNavigateToIssue(annotation);
    }
  }, [annotations, currentIssueIndex, handleNavigateToIssue]);

  const navigateToPreviousIssue = useCallback(() => {
    if (annotations.length === 0) return;

    const prevIndex =
      currentIssueIndex > 0 ? currentIssueIndex - 1 : annotations.length - 1; // Wrap around to end

    const annotation = annotations[prevIndex];
    if (annotation) {
      handleNavigateToIssue(annotation);
    }
  }, [annotations, currentIssueIndex, handleNavigateToIssue]);

  // ---- spec 050 W3 — proofread handlers ----

  /**
   * Build the request paragraph list for the *whole document* in one pass.
   * Segments + hashes the live target text via text-core. Empty docs return
   * an empty list — `proofreadService.run()` short-circuits before any
   * round-trip in that case.
   */
  const buildProofreadParagraphRequests = useCallback(async (): Promise<
    ProofreadParagraphRequest[]
  > => {
    const text = bundle?.target?.text ?? "";
    if (!text.trim()) return [];
    const units = bundle?.review?.units ?? {};
    const paragraphs = segmentParagraphs(text);
    const requests = await Promise.all(
      paragraphs.map(async (p) => {
        const hash = await paragraphHash(p.text);
        return {
          id: buildParagraphId({ hash, startOffset: p.startOffset }),
          hash,
          text: p.text,
          startOffset: p.startOffset,
        };
      })
    );
    // Spec 058 T-09 (FR-009) — a whole-document run skips paragraphs already
    // marked `reviewed`; editing a paragraph downgrades it to `edited`
    // (useSegments reconcile), so it re-enters the next run automatically.
    return requests.filter((r) => units[r.id]?.status !== "reviewed");
  }, [bundle?.target?.text, bundle?.review?.units]);

  /** Find the paragraph containing the given doc offset, or null. */
  const paragraphAtOffset = useCallback(
    async (offset: number): Promise<ProofreadParagraphRequest | null> => {
      const text = bundle?.target?.text ?? "";
      if (!text.trim()) return null;
      const paragraphs = segmentParagraphs(text);
      const hit = paragraphs.find(
        (p) => offset >= p.startOffset && offset <= p.endOffset
      );
      if (!hit) return null;
      const hash = await paragraphHash(hit.text);
      return {
        id: buildParagraphId({ hash, startOffset: hit.startOffset }),
        hash,
        text: hit.text,
        startOffset: hit.startOffset,
      };
    },
    [bundle?.target?.text]
  );

  const proofreadOptions = useMemo(
    () => ({
      provider: settings.aiProvider,
      modelId: settings.aiModel,
      glossary: glossaryContext.length > 0 ? glossaryContext : undefined,
      userWords: userWordContext.length > 0 ? userWordContext : undefined,
      dictionary: dictionaryContext,
      register: proofreadRegister,
      skipStyle: proofreadSkipStyle,
    }),
    [
      settings.aiProvider,
      settings.aiModel,
      glossaryContext,
      userWordContext,
      dictionaryContext,
      proofreadRegister,
      proofreadSkipStyle,
    ]
  );

  const handleProofreadWholeDoc = useCallback(async () => {
    const paragraphs = await buildProofreadParagraphRequests();
    if (paragraphs.length === 0) {
      toast.info(t("nothingToProofread"));
      return;
    }
    const result = await proofread.run(paragraphs, proofreadOptions);
    // Spec 050 refactor / W5 — auto-open the docked Proofread panel when a
    // whole-doc run yields ≥1 proposal. Empty-result runs leave the dock
    // closed; the [Proofread ▾] toolbar entry is the explicit re-entry.
    if (result.ok && result.proposalCount > 0) {
      revealPanel("proofread");
    }
  }, [
    buildProofreadParagraphRequests,
    proofread,
    proofreadOptions,
    revealPanel,
    t,
  ]);

  /**
   * Spec 058 T-07/T-08 — feed `TranslateSource`-produced proposals (bilingual
   * "AI Draft") into the SAME review reducer/rail/overlay the proofread mode
   * uses. This is the unified pipeline's second source: translate becomes a
   * `ProposalSource`, not a wholesale `onTargetChange` write.
   *
   * The proposals arrive already diffed per-paragraph (current target `before`
   * vs AI Kriolu `after`) from `EditorView`, keyed by the live target
   * paragraphId (`hash:offset`) so the existing overlay/anchor/stale effects
   * locate them unchanged. We drop the text-core-only `hunks`/`provenance`
   * fields the reducer doesn't store (it recomputes hunks via `buildHunks`)
   * and dispatch `RUN_SUCCEEDED` — the same action the proofread service path
   * uses — so the rail, j/k nav, accept-all, and per-hunk overlay all work
   * without a fork. Accepting a hunk applies text and (T-09) marks the
   * paragraph `edited`; it does NOT auto-approve.
   */
  const handleAiDraftProposals = useCallback(
    (proposals: Proposal[]) => {
      if (proposals.length === 0) return;
      proofread.dispatch({
        type: "RUN_SUCCEEDED",
        requestedIds: proposals.map((p) => p.paragraphId),
        proposals: proposals.map((p): ProofreadProposal => ({
          paragraphId: p.paragraphId,
          before: p.before,
          after: p.after,
          rationale: p.rationale,
          // text-core's `ProposalCategory` is a superset of the proofread
          // category enum (adds "translation"); the reducer stores it
          // verbatim and `chipsFromProposal` has a chip for "translation"
          // (and title-cases anything uncurated), so the wider union is safe.
          categories: p.categories as ProofreadProposal["categories"],
          ruleIds: p.ruleIds,
        })),
        at: new Date().toISOString(),
      });
      // Whole-doc bilingual draft → surface the docked rail (mirrors the
      // proofread whole-doc auto-open). On mobile the ProposalSheet is the
      // surface; opening the panel state drives both.
      revealPanel("proofread");
    },
    [proofread, revealPanel]
  );

  const handleProofreadSelection = useCallback(async () => {
    const view = targetEditorRef.current?.getView();
    if (!view) return;
    const head = view.state.selection.main.head;
    const paragraph = await paragraphAtOffset(head);
    if (!paragraph) {
      toast.info(t("placeCursorFirst"));
      return;
    }
    proofread.setActiveOverlay(paragraph.id);
    const result = await proofread.runParagraph(paragraph, proofreadOptions);
    // W3 (refactor, W2 carry-over) — transient "Looks good." pill when a
    // selection-scoped run returns zero proposals. The pill renders via
    // the CM6 gutter (`looksGoodField`), so no React layout shift. Skip
    // when the run errored (handled via toast in the rail/IssuesPanel).
    if (result.ok && result.proposalCount === 0) {
      const liveView = targetEditorRef.current?.getView();
      if (liveView) {
        const safeOffset = Math.min(
          paragraph.startOffset,
          liveView.state.doc.length
        );
        const line = liveView.state.doc.lineAt(safeOffset).number;
        liveView.dispatch({
          effects: setLooksGoodEffect.of({
            paragraphId: paragraph.id,
            line,
            until: Date.now() + 1500,
          }),
        });
      }
    }
  }, [paragraphAtOffset, proofread, proofreadOptions, t]);

  const handleProofreadRerun = useCallback(
    async (paragraphId: string) => {
      // Rebuild the paragraph from current doc state (the original `before`
      // may have changed — that's the whole point of rerun).
      const paragraphs = await buildProofreadParagraphRequests();
      // Match by the offset embedded in the original id; otherwise fall
      // through to no-op if the paragraph has been deleted.
      const colon = paragraphId.lastIndexOf(":");
      const oldOffset =
        colon !== -1 ? Number(paragraphId.slice(colon + 1)) : -1;
      const match =
        paragraphs.find(
          (p) =>
            p.id === paragraphId ||
            (oldOffset >= 0 && p.startOffset === oldOffset)
        ) ?? null;
      if (!match) {
        proofread.markOutdated(paragraphId);
        return;
      }
      await proofread.rerun(match, proofreadOptions);
    },
    [buildProofreadParagraphRequests, proofread, proofreadOptions]
  );

  // Spec 059 (S12 Step 3, FR-001/FR-002) — shared emitter for the 4
  // accept/reject call sites below. `segmentId` is deliberately omitted on
  // approve: `useSkrebeController.onReviewEvent` treats `type: "approved"` +
  // a truthy `segmentId` as a TM-ingestion trigger, keyed on `Segment.id` (a
  // nanoid) — an unrelated ID space from this paragraph's `hash:offset`
  // identity. Passing it would spuriously fire a "not saved to TM" toast on
  // every proofread accept. Reject events pass `segmentId = paragraphId`
  // (safe — the TM trigger never fires on `"rejected"`), so the Review Log
  // panel can address the pending proposal directly.
  const emitCorrectionEvent = useCallback(
    (
      type: "approved" | "rejected",
      paragraphId: string,
      proposal: { before: string; after: string },
      segmentId?: string
    ) => {
      handleReviewEvent({
        type,
        ...(segmentId ? { segmentId } : {}),
        data: {
          kind: "review-correction",
          paragraphId,
          before: proposal.before,
          after: proposal.after,
        },
      });
    },
    [handleReviewEvent]
  );

  const handleProofreadAcceptAll = useCallback(async () => {
    const view = targetEditorRef.current?.getView();
    if (!view) return;
    // Iterate pending IDs in doc order; the helper handles per-card stale
    // catches and the toast count.
    const pendingProposals = proofread.pendingIds
      .map((id) => proofread.state.proposals[id])
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const result = await runAcceptAll({
      proposals: pendingProposals,
      outdated: proofread.state.outdated,
      applyOne: async (proposal) => {
        const colon = proposal.paragraphId.lastIndexOf(":");
        const offset =
          colon !== -1 ? Number(proposal.paragraphId.slice(colon + 1)) : 0;
        // T-24: hash the live paragraph slice and pass it as the expected
        // hash. If the live text drifted under us (e.g. concurrent edit),
        // applyProposalInEditor throws StaleProposalError and the rail
        // marks the card outdated.
        const liveSlice = view.state.doc.sliceString(
          offset,
          Math.min(offset + proposal.before.length, view.state.doc.length)
        );
        const expectedParagraphHash = await paragraphHash(liveSlice);
        applyProposalInEditor(view, proposal, offset, {
          expectedParagraphHash,
        });
        // Spec 059 (S12 Step 3, FR-002) — log the correction so a later
        // recurrence-based reducer can mine it. Additive; no UX effect.
        emitCorrectionEvent("approved", proposal.paragraphId, proposal);
      },
      acceptCard: proofread.acceptCard,
      markOutdated: proofread.markOutdated,
    });
    const formatted = formatAcceptAllToast(result);
    if (formatted) {
      if (formatted.kind === "warning") toast.warning(formatted.message);
      else toast.success(formatted.message);
    }
  }, [proofread, emitCorrectionEvent]);

  const handleProofreadAccept = useCallback(
    async (paragraphId: string) => {
      const view = targetEditorRef.current?.getView();
      const proposal = proofread.state.proposals[paragraphId];
      if (!view || !proposal) return;
      try {
        // Re-locate the paragraph by hash prefix. After a prior accept that
        // changed the document length, the `startOffset` encoded in
        // `paragraphId` no longer points at the right slice — but the hash
        // prefix is still a structural identifier for the paragraph's
        // content (which this accept hasn't touched yet).
        const match = await findLiveParagraphByHashPrefix(
          view.state.doc.toString(),
          paragraphId
        );
        if (!match) {
          throw new StaleProposalError(paragraphId, "before-mismatch");
        }
        applyProposalInEditor(view, proposal, match.startOffset, {
          expectedParagraphHash: match.hash,
        });
        proofread.acceptCard(paragraphId);
        // Spec 059 (S12 Step 3, FR-002) — log the correction so a later
        // recurrence-based reducer can mine it. Additive; no UX effect.
        emitCorrectionEvent("approved", paragraphId, proposal);
      } catch (err) {
        // Any apply failure (stale or otherwise) flips the card outdated so
        // the user sees the Re-run path instead of a silent no-op.
        proofread.markOutdated(paragraphId);
        if (err instanceof Error) {
          toast.warning(t("proposalStale"));
        }
      }
    },
    [proofread, emitCorrectionEvent, t]
  );

  /**
   * Spec 059 (S12 Step 3, FR-001) — the reject-path counterpart to accept.
   * No reject-path `ReviewEvent` emission existed anywhere in the app before
   * this spec; this wrapper is the sole new capture point for single-card
   * ignore across all 4 call sites (rail, sheet, docked rail, keyboard).
   */
  const handleProofreadIgnore = useCallback(
    (paragraphId: string) => {
      const proposal = proofread.state.proposals[paragraphId];
      if (proposal) {
        emitCorrectionEvent("rejected", paragraphId, proposal, paragraphId);
      }
      proofread.ignoreCard(paragraphId);
    },
    [proofread, emitCorrectionEvent]
  );

  /**
   * Spec 059 (S12 Step 3, FR-001) — bulk-reject counterpart. `rejectAll`
   * dispatches `CLEAR_ALL`, wiping every pending proposal at once, so the
   * per-item emission must happen first while `state.proposals` still holds
   * the before/after text.
   */
  const handleProofreadRejectAll = useCallback(() => {
    for (const id of proofread.pendingIds) {
      const proposal = proofread.state.proposals[id];
      if (!proposal) continue;
      emitCorrectionEvent("rejected", id, proposal, id);
    }
    proofread.rejectAll();
  }, [proofread, emitCorrectionEvent]);

  const handleProofreadEditAndAccept = useCallback(
    async (paragraphId: string, after: string) => {
      const view = targetEditorRef.current?.getView();
      const proposal = proofread.state.proposals[paragraphId];
      if (!view || !proposal) return;
      try {
        const match = await findLiveParagraphByHashPrefix(
          view.state.doc.toString(),
          paragraphId
        );
        if (!match) {
          throw new StaleProposalError(paragraphId, "before-mismatch");
        }
        applyProposalInEditor(view, { ...proposal, after }, match.startOffset, {
          expectedParagraphHash: match.hash,
        });
        proofread.editAndAccept(paragraphId, after);
      } catch {
        proofread.markOutdated(paragraphId);
        toast.warning(t("proposalStale"));
      }
    },
    [proofread, t]
  );

  const handleProofreadByAnnotation = useCallback(
    async (annotation: Annotation) => {
      const paragraph = await paragraphAtOffset(annotation.range.start);
      if (!paragraph) {
        toast.info(t("cannotLocateParagraph"));
        return;
      }
      // Spec 050 W5 T-30: on mobile the IssuesPanel mounts inside a
      // BottomSheet that covers ~50% of the viewport; if we leave it open
      // after firing the CTA, the inline overlay scrolls into view behind
      // the sheet and the user sees nothing. Close it first so the
      // editor + overlay surface is visible.
      if (isMobile && isIssuesPanelExpanded) {
        toggleIssuesPanel();
      }
      proofread.setActiveOverlay(paragraph.id);
      await proofread.runParagraph(paragraph, proofreadOptions);
    },
    [
      paragraphAtOffset,
      proofread,
      proofreadOptions,
      isMobile,
      isIssuesPanelExpanded,
      toggleIssuesPanel,
      t,
    ]
  );

  // W3 (refactor): popover anchor lives in state but is now pushed by the
  // CM6 ViewPlugin via `bridge.onAnchorChange`. The page no longer wires
  // scroll/resize listeners — every editor update (scroll, edit, wrap
  // reflow) already triggers a `view.update` which the publisher hooks.
  // Coords are viewport-relative; ProofreadPopover uses `position: fixed`.
  const [popoverAnchor, setPopoverAnchor] = useState<{
    top: number;
    left: number;
    placement?: "below" | "above";
    viewportWidth?: number;
  } | null>(null);

  /**
   * Ref holding stable handlers for the `ProofreadOverlayBridge`. The bridge
   * itself must remain a stable object reference for CM6 (otherwise we re-trigger
   * the setOverlayBridgeEffect continuously), but we want it to call our
   * latest React state dispatchers.
   */
  const proofreadBridgeHandlersRef = useRef({
    onRunParagraph: (_id: string) => undefined as void,
    onAcceptHunk: (_id: string, _i: number) => undefined as void,
    onRejectHunk: (_id: string, _i: number) => undefined as void,
    onAcceptAll: (_id: string) => undefined as void,
    onRejectAll: (_id: string) => undefined as void,
    onAnchorChange: (_rect: SpanRect | null) => undefined as void,
  });

  // Destructure stable useCallback members of `proofread` so the effect
  // below depends on individually-stable refs rather than the fresh-object
  // returned by `useProofread()` every render (which would re-fire the
  // effect on every commit; benign today but a maintenance hazard).
  const {
    setActiveOverlay: setActiveProofreadOverlay,
    acceptCard: acceptProofreadCard,
    runParagraph: runProofreadParagraph,
    acceptHunk: proofreadAcceptHunk,
    rejectHunk: proofreadRejectHunk,
  } = proofread;
  useEffect(() => {
    proofreadBridgeHandlersRef.current = {
      onRunParagraph: (paragraphId) => {
        // ✦ click: re-segment the live text, find the paragraph at the
        // gutter line, fire runParagraph + set the overlay active. The
        // `paragraphId` is `offset:N`; fall back to the first paragraph
        // when the live segments have shifted under the click — the prior
        // `|| p.text.length > 0` short-circuit silently picked paragraph 0
        // even when the offset match failed.
        void (async () => {
          const text = bundle?.target?.text ?? "";
          if (!text.trim()) return;
          const paragraphs = segmentParagraphs(text);
          const oldOffset = (() => {
            const colon = paragraphId.lastIndexOf(":");
            return colon === -1 ? -1 : Number(paragraphId.slice(colon + 1));
          })();
          const hit =
            paragraphs.find((p) => p.startOffset === oldOffset) ??
            paragraphs[0];
          if (!hit) return;
          const hash = await paragraphHash(hit.text);
          const paragraph = {
            id: buildParagraphId({ hash, startOffset: hit.startOffset }),
            hash,
            text: hit.text,
            startOffset: hit.startOffset,
          };
          setActiveProofreadOverlay(paragraph.id);
          const result = await runProofreadParagraph(
            paragraph,
            proofreadOptions
          );
          // W3 (refactor, W2 carry-over) — same "Looks good." pill UX
          // for the ✦ gutter click path as for the toolbar Proofread
          // dropdown selection-scoped run.
          if (result.ok && result.proposalCount === 0) {
            const liveView = targetEditorRef.current?.getView();
            if (liveView) {
              const safeOffset = Math.min(
                paragraph.startOffset,
                liveView.state.doc.length
              );
              const line = liveView.state.doc.lineAt(safeOffset).number;
              liveView.dispatch({
                effects: setLooksGoodEffect.of({
                  paragraphId: paragraph.id,
                  line,
                  until: Date.now() + 1500,
                }),
              });
            }
          }
        })();
      },
      onAcceptHunk: (id, hunkIndex) => {
        // PR #123 fix #4: true per-hunk accept. The CM6 doc edit already
        // happened in acceptHunkAt/acceptFocusedHunk; we mirror the splice
        // into the reducer so `proposal.before` updates. For multi-hunk
        // the reducer keeps activeOverlayParagraphId set so effect 4
        // re-publishes the overlay with the surviving hunks; for terminal
        // (last hunk) the reducer flips to applied AND clears the overlay
        // anchor so the now-stale proposal doesn't get re-attached.
        proofreadAcceptHunk(id, hunkIndex);
      },
      onRejectHunk: (id, hunkIndex) => {
        // PR #123 fix #4: per-hunk reject. No doc change here — the
        // reducer recomputes `proposal.after` so the rejected span
        // disappears from the diff. Terminal reject (last surviving hunk)
        // flips the paragraph to ignored and clears the overlay anchor.
        proofreadRejectHunk(id, hunkIndex);
      },
      onAcceptAll: (id) => {
        acceptProofreadCard(id);
        setActiveProofreadOverlay(null);
      },
      onRejectAll: () => {
        setActiveProofreadOverlay(null);
      },
      onAnchorChange: (rect) => {
        // W3 (refactor): the CM6 ViewPlugin pushes viewport coords on every
        // view.update. The page translates the line-rect into the popover
        // anchor shape, choosing above/below placement based on viewport
        // position. `position: fixed` on ProofreadPopover means we no
        // longer need editorRect-relative coords or scroll/resize listeners.
        if (!rect) {
          setPopoverAnchor(null);
          return;
        }
        const viewportHeight =
          typeof window !== "undefined" ? window.innerHeight : 0;
        const viewportWidth =
          typeof window !== "undefined" ? window.innerWidth : 0;
        const isLow = rect.lineTop > viewportHeight * 0.7;
        setPopoverAnchor({
          top: isLow ? rect.lineTop : rect.lineBottom,
          left: rect.left,
          placement: isLow ? "above" : "below",
          viewportWidth,
        });
      },
    };
  }, [
    bundle?.target?.text,
    proofreadOptions,
    setActiveProofreadOverlay,
    acceptProofreadCard,
    runProofreadParagraph,
    proofreadAcceptHunk,
    proofreadRejectHunk,
  ]);

  // Handlers stay stable through the ref above; the bridge itself is rebuilt
  // only when the overlay's copy changes, i.e. on a locale switch, and the
  // effect below re-dispatches it so the ✓ / ✕ / ✦ labels on screen follow.
  const proofreadOverlayBridge = useMemo<ProofreadOverlayBridge>(
    () => ({
      labels: {
        acceptChange: tOverlay("acceptChange"),
        rejectChange: tOverlay("rejectChange"),
        quickPolish: tOverlay("quickPolish"),
        looksGood: tOverlay("looksGood"),
      },
      onRunParagraph: (id) =>
        proofreadBridgeHandlersRef.current.onRunParagraph(id),
      onAcceptHunk: (id, i) =>
        proofreadBridgeHandlersRef.current.onAcceptHunk(id, i),
      onRejectHunk: (id, i) =>
        proofreadBridgeHandlersRef.current.onRejectHunk(id, i),
      onAcceptAll: (id) => proofreadBridgeHandlersRef.current.onAcceptAll(id),
      onRejectAll: (id) => proofreadBridgeHandlersRef.current.onRejectAll(id),
      onAnchorChange: (rect) =>
        proofreadBridgeHandlersRef.current.onAnchorChange(rect),
    }),
    [tOverlay]
  );

  // ---- W4 page→CM6 effect dispatchers ----

  // Wire the bridge into the CM6 state once the view is available.
  // PR #123 fix #3 — depend on `targetViewEpoch` so this re-fires after
  // the target Editor's CM6 view is reconstructed (sourceView / lineNumbers
  // toggle). Without it the new view starts with no bridge and the
  // proofread loop silently dies on the next ✦ click.
  useEffect(() => {
    const view = targetEditorRef.current?.getView();
    if (!view) return;
    view.dispatch({
      effects: setOverlayBridgeEffect.of(proofreadOverlayBridge),
    });
  }, [proofreadOverlayBridge, targetViewEpoch]);

  // Publish paragraph anchors (✦ gutter) whenever the target text changes.
  // The dispatch must happen after the editor view exists AND after the
  // initial value-sync — both effects fire on the same commit when a
  // monolingual bundle first loads, so we wait one rAF to ensure the
  // value-sync's doc transaction has settled before publishing anchors,
  // and then call `requestMeasure` to nudge the gutter ViewPlugin into
  // re-rendering for the new RangeSet. Without the measure the sparks
  // don't appear until the user types (which would otherwise be the
  // first docChanged transaction CM6's gutter recomputes markers for).
  useEffect(() => {
    const view = targetEditorRef.current?.getView();
    if (!view) return;
    const text = bundle?.target?.text ?? "";
    const paragraphs = segmentParagraphs(text);
    const anchors: ParagraphAnchor[] = paragraphs.map((p) => {
      const line = view.state.doc.lineAt(p.startOffset).number;
      return {
        paragraphId: `offset:${p.startOffset}`,
        line,
      };
    });
    const raf = requestAnimationFrame(() => {
      const v = targetEditorRef.current?.getView();
      if (!v) return;
      v.dispatch({ effects: setParagraphAnchorsEffect.of(anchors) });
      v.requestMeasure();
    });
    return () => cancelAnimationFrame(raf);
    // PR #123 fix #3 — `targetViewEpoch` re-publishes anchors after a
    // view remount; the new view starts with empty anchors and would not
    // render any ✦ gutter sparks until the next docChanged.
  }, [bundle?.target?.text, targetViewEpoch]);

  // Publish the active proposal records so the stale-detector knows which
  // paragraphs to watch. Pending-only — applied/ignored/outdated paragraphs
  // don't need watching: their records' (startOffset, beforeLength) snapshot
  // is from request time and grows stale the moment the doc length changes,
  // which would re-fire the detector's bounds check on every commit and
  // recursively flip MARK_OUTDATED in a loop after Accept all.
  useEffect(() => {
    const view = targetEditorRef.current?.getView();
    if (!view) return;
    const records: ActiveProposalRecord[] = [];
    for (const id of proofread.pendingIds) {
      const proposal = proofread.state.proposals[id];
      if (!proposal) continue;
      const colon = id.lastIndexOf(":");
      const startOffset = colon === -1 ? -1 : Number(id.slice(colon + 1));
      if (!Number.isFinite(startOffset) || startOffset < 0) continue;
      records.push({
        paragraphId: id,
        startOffset,
        beforeLength: proposal.before.length,
      });
    }
    view.dispatch({ effects: setActiveProposalsEffect.of(records) });
    // PR #123 fix #3 — re-publish the active proposal records after a
    // view remount so the new stale-detector ViewPlugin knows what to
    // watch. Without this, any pending proposals survive in React state
    // but the detector treats the doc as having zero records and never
    // flips MARK_OUTDATED.
  }, [proofread.pendingIds, proofread.state.proposals, targetViewEpoch]);

  // Drive setProposalEffect / clearProposalEffect from
  // `activeOverlayParagraphId`.
  useEffect(() => {
    const view = targetEditorRef.current?.getView();
    if (!view) return;
    const activeId = proofread.state.activeOverlayParagraphId;
    if (!activeId) {
      const current = view.state.field(proposalField, false);
      if (current) view.dispatch({ effects: clearProposalEffect.of() });
      return;
    }
    const proposal = proofread.state.proposals[activeId];
    if (!proposal) return;
    const colon = activeId.lastIndexOf(":");
    const startOffset = colon === -1 ? 0 : Number(activeId.slice(colon + 1));
    if (!Number.isFinite(startOffset) || startOffset < 0) return;
    const active: ActiveProposal = {
      paragraphId: activeId,
      startOffset,
      before: proposal.before,
      after: proposal.after,
      rationale: proposal.rationale,
      ruleIds: proposal.ruleIds,
      // Refactor W2: title-case chip labels with dedup + junk filter.
      ruleChips: chipsFromProposal(proposal, chipLabel),
      hunks: buildHunks(proposal.before, proposal.after),
      focusedHunkIndex: -1,
    };
    // Spec 050 W5 T-30: when the overlay activates from off-screen (mobile
    // IssuesPanel CTA dispatches `runParagraph` for a paragraph that may
    // not be in view), scroll the paragraph into the editor viewport.
    view.dispatch({
      effects: [
        setProposalEffect.of(active),
        CMEditorView.scrollIntoView(startOffset, { y: "center" }),
      ],
    });
    // PR #123 fix #3 — re-dispatch setProposalEffect after a remount so
    // an active overlay (if any) reappears on the new view.
  }, [
    proofread.state.activeOverlayParagraphId,
    proofread.state.proposals,
    targetViewEpoch,
    chipLabel,
  ]);

  // ---- W4 popover anchor coords ----

  const activeOverlayProposal = useMemo(() => {
    const id = proofread.state.activeOverlayParagraphId;
    if (!id) return null;
    const proposal = proofread.state.proposals[id];
    if (!proposal) return null;
    const colon = id.lastIndexOf(":");
    const startOffset = colon === -1 ? 0 : Number(id.slice(colon + 1));
    if (!Number.isFinite(startOffset) || startOffset < 0) return null;
    return {
      paragraphId: id,
      startOffset,
      before: proposal.before,
      after: proposal.after,
      rationale: proposal.rationale,
      ruleIds: proposal.ruleIds,
      // Refactor W2: title-case chip labels with dedup + junk filter.
      ruleChips: chipsFromProposal(proposal, chipLabel),
      hunks: buildHunks(proposal.before, proposal.after),
      focusedHunkIndex: -1,
    } satisfies ActiveProposal;
  }, [
    proofread.state.activeOverlayParagraphId,
    proofread.state.proposals,
    chipLabel,
  ]);

  const handlePopoverAcceptAll = useCallback(() => {
    const view = targetEditorRef.current?.getView();
    if (!view) return;
    // Refactor W2: surface the user-visible "polished" affordance. The CM6
    // helper already dispatches `clearProposalEffect` and the bridge clears
    // the React-side active overlay; we just need the toast feedback when
    // the overlay actually emptied (no hunks => button is disabled, so a
    // truthy return guarantees something was applied).
    if (acceptAllHunks(view)) toast.success(t("paragraphPolished"));
  }, [t]);

  const handlePopoverReject = useCallback(() => {
    const view = targetEditorRef.current?.getView();
    if (view) view.dispatch({ effects: clearProposalEffect.of() });
    proofread.setActiveOverlay(null);
  }, [proofread]);

  // Anchors map: `{ paragraphId: "#N" }` in doc order. Used by ProposalRail
  // to render the per-card `#N` anchor in the head row.
  const proofreadAnchors = useMemo(() => {
    const anchors: Record<string, string> = {};
    proofread.orderedIds.forEach((id, index) => {
      anchors[id] = `#${index + 1}`;
    });
    return anchors;
  }, [proofread.orderedIds]);

  const orderedProposals = useMemo(
    () =>
      proofread.orderedIds
        .map((id) => proofread.state.proposals[id])
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [proofread.orderedIds, proofread.state.proposals]
  );

  // Wire j/k/y/n + Esc bindings to the rail when it's mounted. Activation
  // gate ensures dictionary navigation `j`/`k` doesn't fire here in the
  // editor (and the editable-target guard inside the hook prevents
  // accidental triggers while typing in the editor).
  useWorkbenchShortcuts({
    proofreadRailActive: proofreadHasProposals,
    onNextProposal: () => {
      const ids = proofread.pendingIds;
      if (ids.length === 0) return;
      const current = proofread.state.activeId;
      const idx = current ? ids.indexOf(current) : -1;
      const nextId = ids[(idx + 1) % ids.length];
      if (nextId) proofread.focus(nextId);
    },
    onPrevProposal: () => {
      const ids = proofread.pendingIds;
      if (ids.length === 0) return;
      const current = proofread.state.activeId;
      const idx = current ? ids.indexOf(current) : -1;
      const prevId = ids[(idx - 1 + ids.length) % ids.length];
      if (prevId) proofread.focus(prevId);
    },
    onAcceptProposal: () => {
      const id = proofread.state.activeId;
      if (id) handleProofreadAccept(id);
    },
    onRejectProposal: () => {
      const id = proofread.state.activeId;
      if (id) handleProofreadIgnore(id);
    },
    onEscape: () => {
      if (proofreadHasProposals) handleProofreadRejectAll();
    },
  });

  // Keyboard shortcuts (T036, T037)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // F8: Navigate to next issue
      // Shift+F8: Navigate to previous issue
      if (e.key === "F8") {
        e.preventDefault();
        if (e.shiftKey) {
          navigateToPreviousIssue();
        } else {
          navigateToNextIssue();
        }
        return;
      }

      // Cmd/Ctrl+Shift+M: Toggle issues panel
      if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "m"
      ) {
        e.preventDefault();
        dismissIssuesPanel();
        return;
      }

      // Cmd/Ctrl+Shift+H: Toggle version history panel
      if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "h"
      ) {
        e.preventDefault();
        toggleHistoryPanel();
        return;
      }

      // Cmd/Ctrl+Shift+G: Toggle glossary panel
      if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "g"
      ) {
        e.preventDefault();
        toggleGlossaryPanel();
        return;
      }

      // Cmd/Ctrl+K: Add selection to word list
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        const view = targetEditorRef.current?.getView();
        if (view) {
          const sel = view.state.sliceDoc(
            view.state.selection.main.from,
            view.state.selection.main.to
          );
          handleUserWordAdd(sel.trim() || undefined);
          setActiveRightPanel("wordlist");
        }
        return;
      }

      // Cmd/Ctrl+Shift+A: Toggle the durable `reviewed` status of the
      // paragraph at the cursor (spec 058 T-09 — one approval gesture, both
      // modes). `getSegmentAtPosition` resolves the paragraph from the target
      // text regardless of mode; `approve/unapproveSegment` write
      // `review.units[paragraphId]` and fire the mode's sink (bilingual → TM
      // auto-write via the controller's aligned-approval path; monolingual →
      // an `approved` review-log event, TM safely skipped when unaligned).
      if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "a"
      ) {
        e.preventDefault();
        const view = targetEditorRef.current?.getView();
        if (view) {
          const seg = getSegmentAtPosition(view.state.selection.main.head);
          if (seg) {
            if (seg.status === "reviewed") {
              // controller's unapproveSegment also drops the TM pair
              unapproveSegment(seg.id);
            } else {
              approveSegment(seg.id);
            }
          }
        }
        return;
      }

      // Cmd/Ctrl+Shift+R: Toggle review log panel
      if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "r"
      ) {
        e.preventDefault();
        toggleReviewLogPanel();
        return;
      }

      // Cmd/Ctrl+S: Save with version snapshot
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === "s"
      ) {
        e.preventDefault();
        handleSaveWithSnapshot();
        return;
      }

      // Cmd/Ctrl+\: Toggle sidebar
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        toggleSidebar();
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    navigateToNextIssue,
    navigateToPreviousIssue,
    runChecks,
    handleSaveWithSnapshot,
    dismissIssuesPanel,
    toggleHistoryPanel,
    toggleGlossaryPanel,
    toggleWordListPanel,
    toggleReviewLogPanel,
    handleUserWordAdd,
    toggleSidebar,
    approveSegment,
    unapproveSegment,
    getSegmentAtPosition,
  ]);

  // Loading state
  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 text-foreground-muted">
          <Spinner className="h-5 w-5" />
          {t("loading")}
        </div>
      </div>
    );
  }

  // Error state
  if (error || !bundle) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-background">
        <p className="font-medium text-destructive">
          {error || t("documentNotFound")}
        </p>
        <button
          onClick={handleGoHome}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          {t("backToDashboard")}
        </button>
      </div>
    );
  }

  // Option C: render the chosen secondary panel as a second instance in the
  // fixed 320px slot. Same props as the primary dock; only the expand/collapse
  // wiring is overridden to point at the secondary-close handler.
  function renderSecondaryPanel(key: PanelKey) {
    switch (key) {
      case "glossary":
        return (
          <GlossaryPanel
            glossary={effectiveGlossary}
            isExpanded
            onToggleExpanded={handleCloseSecondary}
            onAdd={() => handleGlossaryAdd()}
            onEdit={handleGlossaryEdit}
            onDelete={handleGlossaryDelete}
            onImport={handleGlossaryImport}
            onExport={handleGlossaryExport}
            isImporting={isImportingGlossary}
          />
        );
      case "wordlist":
        return (
          <WordListPanel
            words={userWords}
            corrections={wordCorrections}
            isExpanded
            onToggleExpanded={handleCloseSecondary}
            onAdd={() => handleUserWordAdd()}
            onEdit={handleUserWordEdit}
            onDelete={handleUserWordDelete}
            onImport={handleUserWordImport}
            onExport={handleUserWordExport}
            isImporting={isImportingWordList}
          />
        );
      case "issues":
        return (
          <IssuesPanel
            annotations={annotations}
            summary={checkSummary}
            isExpanded
            onToggleExpanded={handleCloseSecondary}
            onNavigateToIssue={handleNavigateToIssue}
            activeAnnotationId={activeAnnotationId}
            targetText={bundle?.target?.text ?? ""}
            getCandidates={getCandidates}
            isLoadingAI={isSuggestionLoading}
            hasFetchedAI={hasFetchedAI}
            onRequestAISuggestions={requestAISuggestions}
            onApplyCandidate={handleApplyCandidate}
            onDismissAnnotation={handleDismissAnnotation}
            onAddToWordList={handleAddToWordList}
            onProofreadParagraph={handleProofreadByAnnotation}
          />
        );
      case "reviewlog":
        return (
          <ReviewLogPanel
            events={reviewLogEvents}
            filter={reviewLogFilter}
            onFilterChange={setReviewLogFilter}
            stats={reviewLogStats}
            isExpanded
            onToggleExpanded={handleCloseSecondary}
          />
        );
      case "proofread":
        return (
          <ProposalRail
            docked
            isExpanded
            proposals={orderedProposals}
            anchors={proofreadAnchors}
            getStatus={proofread.getStatus}
            focusedId={proofread.state.activeId}
            selectedId={proofread.state.activeId}
            onClose={handleCloseSecondary}
            onAcceptAll={handleProofreadAcceptAll}
            onRejectAll={() => {
              handleProofreadRejectAll();
              handleCloseSecondary();
            }}
            onAccept={handleProofreadAccept}
            onIgnore={handleProofreadIgnore}
            onEditAndAccept={handleProofreadEditAndAccept}
            onRerun={handleProofreadRerun}
            onSelect={proofread.focus}
            hasRun={proofreadHasRun}
            isBusy={proofreadIsBusy}
            onRunWholeDocument={handleProofreadWholeDoc}
          />
        );
      case "tm":
        return (
          <TranslationMemoryPanel
            entries={tmEntries}
            count={tmCount}
            bundleId={bundleId}
            mode={bundleMode}
            paragraphIndex={tmMatchContext.paragraphIndex}
            sourceContext={tmMatchContext.sourceContext}
            paragraphMatches={tmMatchContext.matches}
            activeTargetHasText={tmMatchContext.hasText}
            onInsert={handleInsertFromMemory}
            onDeleteEntry={tmDeleteEntry}
            onClearAll={tmClearAll}
            isExpanded
            onToggleExpanded={handleCloseSecondary}
          />
        );
      default:
        return null;
    }
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-background">
      <div className="flex min-h-0 flex-1">
        {(() => {
          const sidebarBody =
            storageMode === "fs" ? (
              <FileTree
                adapter={adapter}
                activeFilePath={activeFilePath}
                onSelectFile={handleSelectFile}
                refreshKey={fileTreeRefreshKey}
              />
            ) : (
              <BundleList
                bundles={bundles}
                activeBundleId={bundleId}
                onSelectBundle={handleSelectBundle}
              />
            );

          return isMobile ? (
            <Drawer
              open={isSidebarDrawerOpen}
              onClose={() => setIsSidebarDrawerOpen(false)}
            >
              <Sidebar
                activeBundleId={bundleId}
                onNewBundle={handleNewBundle}
                onGoHome={handleGoHome}
                isCollapsed={false}
                onToggleCollapse={() => setIsSidebarDrawerOpen(false)}
              >
                {sidebarBody}
              </Sidebar>
            </Drawer>
          ) : (
            <Sidebar
              activeBundleId={bundleId}
              onNewBundle={handleNewBundle}
              onGoHome={handleGoHome}
              isCollapsed={sidebarCollapsed}
              onToggleCollapse={toggleSidebar}
            >
              {sidebarBody}
            </Sidebar>
          );
        })()}

        <main
          className={`flex min-w-0 flex-1 flex-col ${isMobile ? "pb-14" : ""}`}
          data-bundle-mode={bundleMode}
        >
          <Header
            bundle={bundle}
            onTitleChange={handleTitleChange}
            onTitleCommit={handleTitleCommit}
            onSave={handleSaveWithSnapshot}
            onExport={handleExport}
            variant={variant}
            onVariantChange={handleVariantChange}
            saveStatus={saveStatus}
            onRunChecks={handleRunChecks}
            isChecking={isChecking}
            checkSummary={checkSummary}
            isDirty={isDirty}
            onOpenSidebar={() => setIsSidebarDrawerOpen(true)}
            mode={bundleMode}
            onConvertMode={
              storageMode === "idb" ? handleConvertMode : undefined
            }
            sourceView={sourceView}
            onToggleSourceView={isMonolingual ? toggleSourceView : undefined}
            proofreadAction={
              <ProofreadToolbar
                register={proofreadRegister}
                skipStyle={proofreadSkipStyle}
                isBusy={proofreadIsBusy}
                onRunWholeDoc={handleProofreadWholeDoc}
                onRunSelection={handleProofreadSelection}
                onRegisterChange={setProofreadRegister}
                onSkipStyleChange={setProofreadSkipStyle}
              />
            }
          />
          <div className="flex flex-1 overflow-hidden">
            <EditorView
              bundle={bundle}
              onSourceChange={handleSourceChange}
              onTargetChange={handleTargetChange}
              onAiDraftProposals={handleAiDraftProposals}
              variant={variant}
              annotations={annotations}
              sourceEditorRef={sourceEditorRef}
              targetEditorRef={targetEditorRef}
              onReviewEvent={handleReviewEvent}
              segmentData={segmentData}
              translateOptions={{
                provider: settings.aiProvider,
                modelId: settings.aiModel,
                glossary: glossaryContext,
                userWords: userWordContext,
                dictionary: dictionaryContext,
              }}
              glossaryEntries={effectiveGlossary}
              tmFuzzyThreshold={settings.tmFuzzyThreshold}
              onTogglePane={handleTogglePane}
              onAddToGlossary={handleAddToGlossary}
              proofreadOverlay={true}
              alternatives={true}
              onProofreadStale={proofread.markOutdated}
              mode={bundleMode}
              lineNumbers={settings.lineNumbers}
              sourceView={sourceView}
              onTargetViewEpochChange={setTargetViewEpoch}
              onTargetSelectionChange={isTMVisible ? setTMCursor : undefined}
            />
            {/* spec 050 T-20: floating popover anchored below the inline diff. */}
            <ProofreadPopover
              proposal={activeOverlayProposal}
              anchorRect={popoverAnchor}
              onAcceptAll={handlePopoverAcceptAll}
              onReject={handlePopoverReject}
            />
            {/* KG Alternatives popover — caret in a Kriolu word + Mod-. */}
            {alternatives && (
              <AlternativesPopover
                word={alternatives.word}
                alternatives={alternatives.alternatives}
                anchor={alternatives.anchor}
                onInsert={alternatives.onInsert}
                onClose={alternatives.onClose}
              />
            )}
            {/* spec 050 W5 T-26 / PR #123 fix #6: mobile proposal sheet —
                same proposal content as the desktop rail, served via
                BottomSheet (50/90 snap) with a tap-only header. Closing
                the sheet collapses the panel (non-destructive) — the
                queue stays alive and can be re-opened from the toolbar.
                Destructive "discard the run" lives behind the explicit
                "Reject all" header button with a ConfirmDialog. This
                matches desktop's docked-rail ✕ semantics (panel collapse,
                not rejectAll). */}
            {isMobile && (
              <ProposalSheet
                open={isProofreadPanelExpanded}
                onClose={toggleProofreadPanel}
                proposals={orderedProposals}
                anchors={proofreadAnchors}
                getStatus={proofread.getStatus}
                focusedId={proofread.state.activeId}
                selectedId={proofread.state.activeId}
                onAcceptAll={handleProofreadAcceptAll}
                onRejectAll={() => handleProofreadRejectAll()}
                onAccept={handleProofreadAccept}
                onIgnore={handleProofreadIgnore}
                onEditAndAccept={handleProofreadEditAndAccept}
                onRerun={handleProofreadRerun}
                onSelect={proofread.focus}
                hasRun={proofreadHasRun}
                isBusy={proofreadIsBusy}
                onRunWholeDocument={handleProofreadWholeDoc}
              />
            )}
            {/* Desktop: inline panels + icon strip */}
            {!isMobile && (
              <>
                <PanelDock
                  isOpen={activeRightPanel !== "none"}
                  width={panelWidth}
                  onWidthChange={setPanelWidth}
                >
                  <IssuesPanel
                    annotations={annotations}
                    summary={checkSummary}
                    isExpanded={isIssuesPanelExpanded}
                    onToggleExpanded={dismissIssuesPanel}
                    canSplit={canSplit}
                    isSplitOpen={secondaryPanel !== null}
                    onToggleSplit={handleToggleSplit}
                    onNavigateToIssue={handleNavigateToIssue}
                    activeAnnotationId={activeAnnotationId}
                    targetText={bundle.target?.text ?? ""}
                    getCandidates={getCandidates}
                    isLoadingAI={isSuggestionLoading}
                    hasFetchedAI={hasFetchedAI}
                    onRequestAISuggestions={requestAISuggestions}
                    onApplyCandidate={handleApplyCandidate}
                    onDismissAnnotation={handleDismissAnnotation}
                    onAddToWordList={handleAddToWordList}
                    onProofreadParagraph={handleProofreadByAnnotation}
                  />
                  {/* Spec 050 refactor / W5 — docked Proofread panel. Shares
                      the activity strip with Issues in both modes (design
                      intent override 2026-06-03) and is mutually exclusive
                      with the other docked panels. In bilingual mode the
                      rail still drives the Kriolu/target editor only. */}
                  <ProposalRail
                    docked
                    isExpanded={isProofreadPanelExpanded}
                    canSplit={canSplit}
                    isSplitOpen={secondaryPanel !== null}
                    onToggleSplit={handleToggleSplit}
                    proposals={orderedProposals}
                    anchors={proofreadAnchors}
                    getStatus={proofread.getStatus}
                    focusedId={proofread.state.activeId}
                    selectedId={proofread.state.activeId}
                    onClose={toggleProofreadPanel}
                    onAcceptAll={handleProofreadAcceptAll}
                    onRejectAll={() => {
                      handleProofreadRejectAll();
                      setActiveRightPanel("none");
                    }}
                    onAccept={handleProofreadAccept}
                    onIgnore={handleProofreadIgnore}
                    onEditAndAccept={handleProofreadEditAndAccept}
                    onRerun={handleProofreadRerun}
                    onSelect={proofread.focus}
                    hasRun={proofreadHasRun}
                    isBusy={proofreadIsBusy}
                    onRunWholeDocument={handleProofreadWholeDoc}
                  />
                  <VersionHistoryPanel
                    versions={versions}
                    selectedVersionId={selectedVersionId}
                    targetDiff={targetDiff}
                    sourceDiff={sourceDiff}
                    isExpanded={isVersionHistoryExpanded}
                    onToggleExpanded={toggleHistoryPanel}
                    onSelectVersion={selectVersion}
                    onCreateSnapshot={() => createSnapshot()}
                    onRenameVersion={renameVersion}
                    onRestoreVersion={restoreVersion}
                    onDeleteVersion={deleteVersion}
                  />
                  <ReviewLogPanel
                    events={reviewLogEvents}
                    filter={reviewLogFilter}
                    onFilterChange={setReviewLogFilter}
                    stats={reviewLogStats}
                    isExpanded={isReviewLogExpanded}
                    onToggleExpanded={toggleReviewLogPanel}
                    canSplit={canSplit}
                    isSplitOpen={secondaryPanel !== null}
                    onToggleSplit={handleToggleSplit}
                  />
                  <GlossaryPanel
                    glossary={effectiveGlossary}
                    isExpanded={isGlossaryExpanded}
                    onToggleExpanded={toggleGlossaryPanel}
                    onAdd={() => handleGlossaryAdd()}
                    onEdit={handleGlossaryEdit}
                    onDelete={handleGlossaryDelete}
                    onImport={handleGlossaryImport}
                    onExport={handleGlossaryExport}
                    isImporting={isImportingGlossary}
                    canSplit={canSplit}
                    isSplitOpen={secondaryPanel !== null}
                    onToggleSplit={handleToggleSplit}
                  />
                  <WordListPanel
                    words={userWords}
                    corrections={wordCorrections}
                    isExpanded={isWordListExpanded}
                    onToggleExpanded={toggleWordListPanel}
                    onAdd={() => handleUserWordAdd()}
                    onEdit={handleUserWordEdit}
                    onDelete={handleUserWordDelete}
                    onImport={handleUserWordImport}
                    onExport={handleUserWordExport}
                    isImporting={isImportingWordList}
                    canSplit={canSplit}
                    isSplitOpen={secondaryPanel !== null}
                    onToggleSplit={handleToggleSplit}
                  />
                  <TranslationMemoryPanel
                    entries={tmEntries}
                    count={tmCount}
                    bundleId={bundleId}
                    mode={bundleMode}
                    paragraphIndex={tmMatchContext.paragraphIndex}
                    sourceContext={tmMatchContext.sourceContext}
                    paragraphMatches={tmMatchContext.matches}
                    activeTargetHasText={tmMatchContext.hasText}
                    onInsert={handleInsertFromMemory}
                    onDeleteEntry={tmDeleteEntry}
                    onClearAll={tmClearAll}
                    isExpanded={isTMExpanded}
                    onToggleExpanded={toggleTMPanel}
                    canSplit={canSplit}
                    isSplitOpen={secondaryPanel !== null}
                    onToggleSplit={handleToggleSplit}
                  />
                </PanelDock>
                {secondaryPanel !== null && (
                  <SecondaryPanelDock>
                    {secondaryPanel === "__choose" ? (
                      <OpenBesideChooser
                        primary={activeRightPanel as PanelKey}
                        onPick={handlePickCompanion}
                        onClose={handleCloseSecondary}
                      />
                    ) : (
                      renderSecondaryPanel(secondaryPanel)
                    )}
                  </SecondaryPanelDock>
                )}
                <PanelIconStrip
                  activePanel={activeRightPanel}
                  secondaryPanel={
                    isPanelKey(secondaryPanel) ? secondaryPanel : null
                  }
                  onTogglePanel={handleTogglePanel}
                  issuesSummary={checkSummary}
                  proofreadProposalCount={proofreadProposalCount}
                  versionCount={versions.length}
                  reviewLogCount={reviewLogStats.total}
                  glossaryCount={effectiveGlossary.length}
                  wordListCount={userWords.length}
                  translationMemoryCount={tmCount}
                />
              </>
            )}
          </div>
          <footer className="hidden h-10 shrink-0 items-center justify-between border-t border-border bg-background px-6 select-none md:flex">
            <div className="flex items-center gap-4 text-[10px] font-medium text-foreground-muted">
              <span className="flex items-center gap-1.5 tracking-wider uppercase">
                <svg
                  className="h-3 w-3"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                {t("modifiedAt", {
                  time: format.dateTime(bundle.meta.updatedAt, {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                })}
              </span>
              <span className="h-3 w-px bg-border"></span>
              <span className="flex items-center gap-1.5 tracking-wider uppercase">
                {bundle.source === undefined
                  ? "—"
                  : tCommon("charCount", { count: bundle.source.text.length })}
              </span>
              <span className="flex items-center gap-1.5 font-bold tracking-wider text-primary uppercase">
                {bundle.target === undefined
                  ? "—"
                  : t("kriolWordCount", {
                      count: bundle.target.text.split(/\s+/).filter(Boolean)
                        .length,
                    })}
              </span>
              {/* W1 / audit-E2: APPROVED + TM PAUSED are translation-flow
                  segments — hide them in monolingual mode so the status
                  bar reads as proofread-relevant only. */}
              {!isMonolingual && totalCount > 0 && (
                <>
                  <span className="h-3 w-px bg-border"></span>
                  <span
                    className={`flex items-center gap-1.5 font-bold tracking-wider uppercase ${approvedCount === totalCount ? "text-success" : ""}`}
                  >
                    {t("approvedCount", {
                      approved: approvedCount,
                      total: totalCount,
                    })}
                  </span>
                </>
              )}
              {!isMonolingual && !isTMAligned && totalCount > 0 && (
                <span
                  className="text-[10px] tracking-wider text-warning uppercase"
                  title={t("tmPausedTooltip")}
                >
                  {t("tmPaused")}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <div className="rounded border border-border px-1.5 py-0.5 font-mono text-[9px] text-foreground-faint">
                {t("markdown")}
              </div>
              <div className="rounded border border-border px-1.5 py-0.5 font-mono text-[9px] text-foreground-faint">
                {t("alupec")}
              </div>
            </div>
          </footer>
        </main>

        {/* Mobile panel overlays — all use BottomSheet for consistent UX */}
        {isMobile && (
          <>
            <BottomSheet
              open={isIssuesPanelExpanded}
              onClose={dismissIssuesPanel}
              title={tPanels("issues")}
            >
              <IssuesPanel
                annotations={annotations}
                summary={checkSummary}
                isExpanded={true}
                onToggleExpanded={dismissIssuesPanel}
                onNavigateToIssue={handleNavigateToIssue}
                activeAnnotationId={activeAnnotationId}
                targetText={bundle.target?.text ?? ""}
                getCandidates={getCandidates}
                isLoadingAI={isSuggestionLoading}
                hasFetchedAI={hasFetchedAI}
                onRequestAISuggestions={requestAISuggestions}
                onApplyCandidate={handleApplyCandidate}
                onDismissAnnotation={handleDismissAnnotation}
                onAddToWordList={handleAddToWordList}
                onProofreadParagraph={handleProofreadByAnnotation}
                embedded
              />
            </BottomSheet>
            <BottomSheet
              open={isVersionHistoryExpanded}
              onClose={toggleHistoryPanel}
              title={tPanels("history")}
              actions={
                <button
                  onClick={() => createSnapshot()}
                  className="rounded p-1.5 text-foreground-muted transition-colors hover:bg-background-secondary hover:text-foreground"
                  title={t("createSnapshot")}
                  aria-label={t("createSnapshot")}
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
              }
            >
              <VersionHistoryPanel
                versions={versions}
                selectedVersionId={selectedVersionId}
                targetDiff={targetDiff}
                sourceDiff={sourceDiff}
                isExpanded={true}
                onToggleExpanded={toggleHistoryPanel}
                onSelectVersion={selectVersion}
                onCreateSnapshot={() => createSnapshot()}
                onRenameVersion={renameVersion}
                onRestoreVersion={restoreVersion}
                onDeleteVersion={deleteVersion}
                embedded
              />
            </BottomSheet>
            <BottomSheet
              open={isReviewLogExpanded}
              onClose={toggleReviewLogPanel}
              title={tPanels("reviewlog")}
            >
              <ReviewLogPanel
                events={reviewLogEvents}
                filter={reviewLogFilter}
                onFilterChange={setReviewLogFilter}
                stats={reviewLogStats}
                isExpanded={true}
                onToggleExpanded={toggleReviewLogPanel}
                embedded
              />
            </BottomSheet>
            <BottomSheet
              open={isGlossaryExpanded}
              onClose={toggleGlossaryPanel}
              title={tPanels("glossary")}
              actions={
                <button
                  onClick={() => handleGlossaryAdd()}
                  className="rounded p-1.5 text-foreground-muted transition-colors hover:bg-background-secondary hover:text-foreground"
                  title={t("addGlossaryEntry")}
                  aria-label={t("addGlossaryEntry")}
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
              }
            >
              <GlossaryPanel
                glossary={effectiveGlossary}
                isExpanded={true}
                onToggleExpanded={toggleGlossaryPanel}
                onAdd={() => handleGlossaryAdd()}
                onEdit={handleGlossaryEdit}
                onDelete={handleGlossaryDelete}
                onImport={handleGlossaryImport}
                onExport={handleGlossaryExport}
                isImporting={isImportingGlossary}
                embedded
              />
            </BottomSheet>
            <BottomSheet
              open={isWordListExpanded}
              onClose={toggleWordListPanel}
              title={tPanels("wordlist")}
              actions={
                <button
                  onClick={() => handleUserWordAdd()}
                  className="rounded p-1.5 text-foreground-muted transition-colors hover:bg-background-secondary hover:text-foreground"
                  title={t("addWord")}
                  aria-label={t("addWord")}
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
              }
            >
              <WordListPanel
                words={userWords}
                corrections={wordCorrections}
                isExpanded={true}
                onToggleExpanded={toggleWordListPanel}
                onAdd={() => handleUserWordAdd()}
                onEdit={handleUserWordEdit}
                onDelete={handleUserWordDelete}
                onImport={handleUserWordImport}
                onExport={handleUserWordExport}
                isImporting={isImportingWordList}
                embedded
              />
            </BottomSheet>
            <BottomSheet
              open={isTMExpanded}
              onClose={toggleTMPanel}
              title={`${tPanels("tm")}${tmCount > 0 ? ` · ${tmCount}` : ""}`}
            >
              <TranslationMemoryPanel
                entries={tmEntries}
                count={tmCount}
                bundleId={bundleId}
                mode={bundleMode}
                paragraphIndex={tmMatchContext.paragraphIndex}
                sourceContext={tmMatchContext.sourceContext}
                paragraphMatches={tmMatchContext.matches}
                activeTargetHasText={tmMatchContext.hasText}
                onInsert={handleInsertFromMemory}
                onDeleteEntry={tmDeleteEntry}
                onClearAll={tmClearAll}
                isExpanded={true}
                onToggleExpanded={toggleTMPanel}
                embedded
              />
            </BottomSheet>
          </>
        )}

        {/* Mobile bottom tab bar */}
        {isMobile && (
          <MobileTabBar
            activePanel={activeRightPanel}
            onTogglePanel={handleTogglePanel}
            issuesSummary={checkSummary}
            proofreadProposalCount={proofreadProposalCount}
            glossaryCount={effectiveGlossary.length}
            wordListCount={userWords.length}
            versionCount={versions.length}
            reviewLogCount={reviewLogStats.total}
            translationMemoryCount={tmCount}
          />
        )}

        {/* Glossary import scope picker */}
        {isImportScopeDialogOpen && (
          <ImportScopeDialog
            onConfirm={handleImportWithScope}
            onCancel={() => setIsImportScopeDialogOpen(false)}
          />
        )}

        {/* Glossary entry form dialog */}
        {isGlossaryFormOpen && (
          <GlossaryEntryModal
            open={isGlossaryFormOpen}
            onClose={() => {
              setIsGlossaryFormOpen(false);
              setGlossaryFormEntry(undefined);
              setGlossaryFormInitialSource(undefined);
              setGlossaryFormInitialTarget(undefined);
            }}
            mode={glossaryFormEntry ? "edit" : "add"}
            context="editor"
            showScopeToggle
            initialScope={
              glossaryFormEntry &&
              effectiveGlossary.find(
                (e) =>
                  e.id === glossaryFormEntry.id &&
                  "_origin" in e &&
                  e._origin.kind === "global"
              )
                ? "global"
                : glossaryFormEntry
                  ? "bundle"
                  : "global"
            }
            initialSource={glossaryFormInitialSource}
            initialTargets={
              glossaryFormInitialTarget
                ? [glossaryFormInitialTarget]
                : undefined
            }
            editingEntry={glossaryFormEntry}
            existingGlossary={effectiveGlossary}
            onSubmit={handleScopedGlossarySave}
          />
        )}

        {/* User word entry modal (Spec 052 W3/T-18 — replaces UserWordForm). */}
        <WordEntryModal
          open={isUserWordFormOpen}
          context="editor"
          mode={userWordFormEntry ? "edit" : "add"}
          entry={userWordFormEntry ?? null}
          initialWord={userWordInitialText}
          collections={[
            { id: DEFAULT_COLLECTION_ID, name: DEFAULT_COLLECTION_NAME },
          ]}
          defaultCollectionId={DEFAULT_COLLECTION_ID}
          onClose={() => {
            setIsUserWordFormOpen(false);
            setUserWordFormEntry(undefined);
            setUserWordInitialText(undefined);
          }}
          onSubmit={handleAddWord}
        />

        {/* Pane removal confirmation (only when the pane has content) */}
        {pendingPaneRemoval && (
          <ConfirmDialog
            title={
              pendingPaneRemoval === "removeSource"
                ? t("removeSourcePaneTitle")
                : t("removeTargetPaneTitle")
            }
            message={
              pendingPaneRemoval === "removeSource"
                ? t("removeSourcePaneMessage")
                : t("removeTargetPaneMessage")
            }
            confirmLabel={t("removePaneConfirm")}
            variant="destructive"
            onConfirm={() => {
              applyPaneToggle(pendingPaneRemoval);
              setPendingPaneRemoval(null);
            }}
            onCancel={() => setPendingPaneRemoval(null)}
          />
        )}

        {/*
         * Destructive bilingual → monolingual conversion confirmation
         * (spec 050 mobile-parity follow-up, 2026-06-03). Owned at the
         * page level so both the desktop chip dropdown (ModeConvertMenu)
         * and the mobile OverflowMenu's Convert action route through the
         * same gate. `handleConvertMode` only sets `pendingModeConvert`
         * when `bundle.source.text` is non-empty.
         */}
        {pendingModeConvert && (
          <ConfirmDialog
            title={t("convertToMonoTitle")}
            message={t("convertToMonoMessage")}
            confirmLabel={t("convertToMonoConfirm")}
            variant="destructive"
            onConfirm={() => {
              commitConvertMode(pendingModeConvert);
              setPendingModeConvert(null);
            }}
            onCancel={() => setPendingModeConvert(null)}
          />
        )}
      </div>
    </div>
  );
}
