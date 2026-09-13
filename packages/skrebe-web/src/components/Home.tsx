"use client";

import { useState, useRef, useCallback, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import type { BundleMode } from "@papia/text-core";
import type { BundleListItem } from "@/types";
import { AppHeader } from "@/components/AppHeader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { TitleAccent } from "@/components/TitleAccent";
import {
  ChoiceCard,
  StartChooser,
  StartChooserTrigger,
  startCopyKeyForMode,
} from "@/components/StartChooser";
import { useStorageMode } from "@/components/storage/StorageModeProvider";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";

/**
 * Spec 050 refactor / W1 — audit-E5: small mode chip on each draft
 * card so the curator can see whether a draft is `Monolingual`
 * (proofread editor) or `Bilingual` (split-view editor) before
 * opening it. Primary tint for monolingual signals proofread mode;
 * neutral tint for bilingual matches the legacy translation flow.
 */
function ModeChip({ mode }: { mode: BundleMode }) {
  const tCommon = useTranslations("common");
  const isMono = mode === "monolingual";
  return (
    <span
      data-testid="mode-chip"
      data-mode={mode}
      className={
        isMono
          ? "rounded-full bg-primary/10 px-1.5 py-0.5 text-[9.5px] font-bold tracking-[0.1em] text-primary uppercase"
          : "rounded-full border border-border bg-background-tertiary px-1.5 py-0.5 text-[9.5px] font-bold tracking-[0.1em] text-foreground-muted uppercase"
      }
    >
      {isMono ? tCommon("monolingual") : tCommon("bilingual")}
    </span>
  );
}

interface HomeProps {
  bundles: BundleListItem[];
  onSelectBundle: (id: string) => void;
  /**
   * Spec 050 refactor / W7 §10b — mode is picked at creation time via the
   * `StartChooser` (`monolingual` → proofread editor; `bilingual` →
   * English↔Kriolu split). Home owns the chooser state and forwards the
   * mode here; SkrebeApp branches on it to call `adapter.create()` with or
   * without a `source` field.
   */
  onCreateBundle: (mode: BundleMode) => void;
  onImport: (file: File) => void;
  onDeleteBundle: (id: string) => void;
  isImporting?: boolean;
  /** Folder-picker click handler. `undefined` renders the chooser footer button disabled. */
  onOpenFolder?: () => void;
  /** Tooltip explaining why "Open folder" is disabled. */
  openFolderDisabledReason?: string;
  /** Banner area rendered between AppHeader and the search bar (e.g., storage mode chrome). */
  storageBar?: ReactNode;
}

export function Home({
  bundles,
  onSelectBundle,
  onCreateBundle,
  onImport,
  onDeleteBundle,
  isImporting,
  onOpenFolder,
  openFolderDisabledReason,
  storageBar,
}: HomeProps): ReactNode {
  const t = useTranslations("home");
  const tCommon = useTranslations("common");
  const tStart = useTranslations("startChooser");
  const format = useLocaleFormat();
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [chooserOpen, setChooserOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Spec 050 Task 2 / ADR-0023 — FS mode is monolingual-only; surface the
  // constraint in the StartChooser so the bilingual card is honestly disabled
  // (the FsAdapter throws on bilingual creation since Task 1).
  const { mode: storageMode } = useStorageMode();

  // Review fix #7 — double-tap on a ChoiceCard would fire `onCreateBundle`
  // twice while the first `adapter.create()` + `router.push()` chain is
  // still in flight, creating two orphaned bundles. SkrebeApp's handler
  // is `() => void`-typed so we can't await it here — gate via a ref
  // that latches until navigation unmounts this component. A defensive
  // timeout releases the latch if create() fails silently and no nav
  // happens.
  const isCreatingRef = useRef(false);
  const handleCreateBundle = useCallback(
    (mode: BundleMode) => {
      if (isCreatingRef.current) return;
      isCreatingRef.current = true;
      try {
        onCreateBundle(mode);
      } finally {
        setTimeout(() => {
          isCreatingRef.current = false;
        }, 2000);
      }
    },
    [onCreateBundle]
  );

  const openChooser = () => setChooserOpen(true);
  const closeChooser = () => setChooserOpen(false);

  const query = searchQuery.toLowerCase();
  const filteredBundles = bundles.filter(
    (bundle) =>
      bundle.title.toLowerCase().includes(query) ||
      (bundle.sourcePreview?.toLowerCase().includes(query) ?? false)
  );

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImport(file);
      e.target.value = ""; // Reset for re-import
    }
  };

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeleteTarget(id);
  };

  function renderDocumentList(): React.ReactNode {
    if (filteredBundles.length > 0) {
      return (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredBundles.map((bundle) => (
            <div
              key={bundle.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectBundle(bundle.id)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectBundle(bundle.id);
                }
              }}
              className="group relative flex min-h-[178px] cursor-pointer flex-col overflow-hidden rounded-xl border border-border bg-card p-6 text-left shadow-sm transition-all hover:border-primary/30 hover:bg-background-secondary hover:shadow-md"
            >
              <div className="mb-3 flex items-start gap-2">
                <h3 className="line-clamp-2 min-w-0 flex-1 text-[17px] leading-snug font-bold tracking-[-0.01em] text-foreground sm:text-[18px]">
                  {bundle.title || tCommon("untitledDocument")}
                </h3>
                {bundle.mode && (
                  <span className="ml-auto self-start">
                    <ModeChip mode={bundle.mode} />
                  </span>
                )}
                <button
                  onClick={(e) => handleDelete(e, bundle.id)}
                  className="rounded p-1 text-foreground-faint opacity-0 transition-colors group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
                  title={t("deleteDocument")}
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
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                </button>
              </div>

              <p className="mb-6 line-clamp-3 flex-1 text-sm leading-relaxed text-foreground-muted">
                {bundle.sourcePreview || t("noContentYet")}
              </p>

              <div className="mt-auto flex items-center justify-between">
                <div className="flex items-center gap-2 text-[11px] font-medium text-foreground-faint">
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
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  {format.dateTime(bundle.updatedAt, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </div>
                <div className="rounded border border-border bg-background px-2 py-0.5 text-[10px] font-bold tracking-tighter text-foreground-faint uppercase">
                  {tCommon("charCount", {
                    count: bundle.sourcePreview?.length || 0,
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (bundles.length === 0) {
      // W7 §10b — full-bleed empty-state hero. Promotes the same two
      // ChoiceCards used inside the modal: when there's nothing else on
      // screen, teaching the mode choice is worth the space.
      return (
        <div
          className="rounded-2xl border border-dashed border-border bg-background-secondary/30 p-8 sm:p-10"
          data-testid="home-empty-hero"
        >
          <h3 className="mb-2 text-lg font-semibold text-foreground">
            {tStart("heading")}
          </h3>
          {/* Spec 065 FR-002 — shared with the modal so the two surfaces can't
              drift apart again, and storage-mode aware so folder mode says what
              it actually enforces (ADR-0023). */}
          <p className="mb-6 max-w-md text-sm text-foreground-muted">
            {tStart(startCopyKeyForMode(storageMode))}
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* `adapterMode` is what carries the ADR-0023 folder-mode lock:
                `FsAdapter.create()` rejects bilingual creation, and the card
                derives its own disabled state from it. The hero used to omit
                the lock entirely and offer a draft the adapter would refuse. */}
            <ChoiceCard
              mode="monolingual"
              onPick={handleCreateBundle}
              size="hero"
              adapterMode={storageMode}
            />
            <ChoiceCard
              mode="bilingual"
              onPick={handleCreateBundle}
              size="hero"
              adapterMode={storageMode}
            />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3 text-[12px] text-foreground-muted">
            <button
              onClick={handleImportClick}
              disabled={isImporting}
              className="rounded-md border border-border px-3 py-1.5 font-medium transition-all hover:bg-background-secondary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isImporting ? tCommon("importing") : tCommon("importPapiaJson")}
            </button>
            {onOpenFolder && (
              <button
                onClick={onOpenFolder}
                disabled={Boolean(openFolderDisabledReason)}
                title={openFolderDisabledReason}
                className="rounded-md border border-border px-3 py-1.5 font-medium transition-all hover:bg-background-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {tStart("openFolder")}
              </button>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <svg
          className="mb-4 h-10 w-10 text-foreground-faint"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <h3 className="mb-1 text-base font-semibold text-foreground">
          {t("noResults", { query: searchQuery })}
        </h3>
        <p className="mb-4 text-sm text-foreground-muted">
          {t("noResultsHint")}
        </p>
        <button
          onClick={() => setSearchQuery("")}
          className="text-sm font-medium text-primary transition-colors hover:text-primary-hover"
        >
          {t("clearSearch")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto bg-background selection:bg-primary/10">
      <input
        ref={fileInputRef}
        type="file"
        accept=".papia.json,application/json"
        onChange={handleFileChange}
        className="hidden"
      />

      <AppHeader
        onImport={handleImportClick}
        actions={<StartChooserTrigger onClick={openChooser} />}
      />

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {storageBar}
        {/* Mobile hero — chip wordmark hides <440px, so give /skrebe a
            text identity on phones until the md hero kicks in. */}
        <div className="mb-8 md:hidden">
          <div className="relative mb-1 inline-block">
            <h1 className="text-[28px] leading-none font-extrabold tracking-[-0.02em] text-foreground">
              Skrebe
            </h1>
            <TitleAccent />
          </div>
          <p className="mt-3 text-sm text-foreground-muted">
            {t("brandTagline")}
          </p>
        </div>
        {/* Hero Title */}
        <div className="mb-12 hidden sm:mb-14 md:block">
          <div className="relative mb-1 inline-block">
            <h1 className="text-[38px] leading-none font-extrabold tracking-[-0.03em] text-foreground sm:text-[46px]">
              Skrebe
            </h1>
            <TitleAccent />
          </div>
          <p className="mt-4 text-base text-foreground-muted">
            {t("brandTagline")}
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative mb-8 sm:mb-10">
          <svg
            className="absolute top-1/2 left-[18px] h-5 w-5 -translate-y-1/2 text-foreground-faint"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            type="text"
            placeholder={t("searchDocuments")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-border bg-card py-[15px] pr-4 pl-[50px] text-[15px] text-foreground shadow-sm transition-all placeholder:text-foreground-faint focus:border-primary/40 focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </div>

        {/* Document List */}
        <h2 className="mb-4 text-xs font-bold tracking-[0.2em] text-foreground-faint uppercase">
          {t("myDrafts")}
        </h2>

        {renderDocumentList()}
      </div>

      {/* Mobile FAB */}
      <button
        onClick={openChooser}
        className="fixed right-6 bottom-6 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-all hover:bg-primary-hover active:scale-95 sm:hidden"
        style={{
          bottom: "max(1.5rem, calc(env(safe-area-inset-bottom, 0px) + 1rem))",
        }}
        aria-label={t("newDocument")}
      >
        <Plus className="h-6 w-6" />
      </button>

      {deleteTarget && (
        <ConfirmDialog
          title={t("deleteDocumentTitle")}
          message={t("deleteDocumentMessage")}
          confirmLabel={tCommon("delete")}
          variant="destructive"
          onConfirm={() => {
            onDeleteBundle(deleteTarget);
            setDeleteTarget(null);
          }}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      <StartChooser
        open={chooserOpen}
        onClose={closeChooser}
        onPick={handleCreateBundle}
        onImport={handleImportClick}
        isImporting={isImporting}
        onOpenFolder={onOpenFolder}
        openFolderDisabledReason={openFolderDisabledReason}
        adapterMode={storageMode}
      />
    </div>
  );
}
