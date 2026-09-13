"use client";

/**
 * Spec 050 refactor / W7 §10b — "Start a document" chooser.
 *
 * Replaces the silent monolingual default in `Home.tsx` / `NewBundleButton`.
 * Mode is consequential — one direction is lossy — so we make the choice
 * explicit and *equally weighted* at creation time instead of burying one
 * option behind a caret menu.
 *
 * NOTE (spec 065 FR-002): this docstring used to claim the choice was
 * "effectively irreversible". That stopped being true when the header mode chip
 * gained `ModeConvertMenu` — in browser storage both directions convert, and
 * only bilingual→monolingual costs anything (it drops `bundle.source`). Folder
 * storage is monolingual-only per ADR-0023, which is a different constraint and
 * the one `startCopyForMode` actually describes.
 *
 * Exports:
 * - `ChoiceCard` — one of the two equal options. Reused full-bleed in the
 *   empty-state hero (when there are zero drafts), wrapped in the modal
 *   below otherwise.
 * - `StartChooser` — the modal: two cards, secondary footer (Open folder…
 *   + Import .papia.json…), Esc/backdrop dismiss via the Modal shell.
 *
 * Wiring contract (see `Home.tsx`):
 * - `onPick("monolingual")` → `adapter.create({ target: "" })` → proofread editor.
 * - `onPick("bilingual")`  → `adapter.create({ source: "", target: "" })` → split editor.
 */

import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  Pen,
  Languages,
  FolderOpen,
  Upload,
  Plus,
  ChevronDown,
} from "lucide-react";
import type { BundleMode } from "@papia/text-core";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import type { StorageMode } from "@/components/storage/StorageModeProvider";
import { cn } from "@/lib/utils";

interface ChoiceCardProps {
  mode: BundleMode;
  onPick: (mode: BundleMode) => void;
  /** Card layout variant. `modal` = compact pair inside the chooser; `hero` = full-bleed empty-state. */
  size?: "modal" | "hero";
  /**
   * Active storage adapter kind. The card derives its own availability from
   * this — see `FS_BILINGUAL_DISABLED_REASON`. Defaults to `"idb"`, which
   * imposes no constraint.
   */
  adapterMode?: StorageMode;
}

/**
 * One of the two equal "starting points". The two-pane preview is the
 * payload — a plain text menu can't show that bilingual = side-by-side
 * split, and that's the consequence we want curators to see *before*
 * picking. Don't replace the preview blocks with an icon.
 *
 * Spec 065 FR-002 — the ADR-0023 folder-mode lock lives *in here*, not at the
 * call sites. It used to be passed in as `disabled` + `disabledReason`, and
 * the empty-state hero in `Home.tsx` simply forgot to pass it, offering a
 * bilingual draft that `FsAdapter.create()` then refused to make. A third
 * surface now inherits the constraint by construction.
 */
export function ChoiceCard({
  mode,
  onPick,
  size = "modal",
  adapterMode = "idb",
}: ChoiceCardProps) {
  const t = useTranslations("startChooser");
  const isMono = mode === "monolingual";
  const disabled = !isMono && adapterMode === "fs";
  // Resolved here, not at module scope: a `const` holding a translated string
  // is evaluated once per process and freezes the first-seen locale (FR-003).
  const disabledReason = disabled ? t("fsBilingualDisabled") : undefined;
  const Icon = isMono ? Pen : Languages;
  const title = isMono ? t("monoTitle") : t("bilingualTitle");
  const description = isMono ? t("monoDescription") : t("bilingualDescription");

  // Modal: tight pair, compact padding. Hero: full-bleed empty state, larger preview + breathing room.
  const sizing = size === "hero" ? "p-7 min-h-[260px]" : "p-5 min-h-[220px]";

  // a11y: disabled cards must not paint a focus ring (would confuse keyboard
  // users — they'd see a focusable affordance that does nothing). And the
  // `title` tooltip isn't reliably exposed to AT, so we mirror the reason
  // into a visually-hidden span linked via aria-describedby.
  const reasonId = useId();

  return (
    <button
      type="button"
      onClick={() => {
        if (disabled) return;
        onPick(mode);
      }}
      disabled={disabled}
      title={disabled ? disabledReason : undefined}
      aria-describedby={disabled && disabledReason ? reasonId : undefined}
      data-testid={`choice-${isMono ? "mono" : "bilingual"}`}
      className={cn(
        "group relative flex flex-col items-start gap-3 rounded-xl border border-border bg-card text-left transition-all",
        disabled
          ? "cursor-not-allowed opacity-50 focus-visible:outline-none"
          : "hover:border-primary/40 hover:bg-background-secondary hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
        sizing
      )}
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary">
        <Icon className="h-4 w-4" aria-hidden="true" strokeWidth={1.8} />
      </span>

      {/* Mini preview — single pane vs. split. Pure decorative; aria-hidden. */}
      <span
        aria-hidden="true"
        className={cn(
          "flex w-full gap-1.5 rounded-md border border-border bg-background-secondary p-2",
          size === "hero" ? "h-20" : "h-14"
        )}
      >
        {isMono ? (
          <span className="flex h-full w-full flex-col justify-between rounded-sm bg-card px-2 py-1.5">
            <span className="h-1 w-3/4 rounded-full bg-border" />
            <span className="h-1 w-2/3 rounded-full bg-border" />
            <span className="h-1 w-1/2 rounded-full bg-border" />
          </span>
        ) : (
          <>
            <span className="flex h-full flex-1 flex-col justify-between rounded-sm bg-background-tertiary px-2 py-1.5">
              <span className="h-1 w-3/4 rounded-full bg-border" />
              <span className="h-1 w-2/3 rounded-full bg-border" />
              <span className="h-1 w-1/2 rounded-full bg-border" />
            </span>
            <span className="flex h-full flex-1 flex-col justify-between rounded-sm bg-card px-2 py-1.5">
              <span className="h-1 w-3/4 rounded-full bg-border" />
              <span className="h-1 w-2/3 rounded-full bg-border" />
              <span className="h-1 w-1/2 rounded-full bg-border" />
            </span>
          </>
        )}
      </span>

      <span className="text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
        {title}
      </span>
      <span className="text-[12px] leading-relaxed text-foreground-muted">
        {description}
      </span>

      {/* AT-only mirror of the `title` tooltip. Rendered only when disabled
          so it doesn't leak into the enabled card's accessible name. */}
      {disabled && disabledReason ? (
        <span id={reasonId} className="sr-only">
          {disabledReason}
        </span>
      ) : null}
    </button>
  );
}

interface StartChooserProps {
  open: boolean;
  onClose: () => void;
  onPick: (mode: BundleMode) => void;
  onImport: () => void;
  isImporting?: boolean;
  /**
   * Folder-picker handler. `undefined` renders the secondary button disabled.
   * Returning a Promise (e.g., `showDirectoryPicker`) is awaited before the
   * modal closes so the picker isn't backgrounded against a hidden modal.
   * If the handler throws, the modal stays open so the user can retry.
   */
  onOpenFolder?: () => void | Promise<void>;
  /** Tooltip explaining why "Open folder" is disabled (browser unsupported, etc.). */
  openFolderDisabledReason?: string;
  /**
   * Active storage adapter kind. In `"fs"` mode the bilingual ChoiceCard
   * is disabled per ADR-0023 (folder mode is monolingual-only — the FS
   * adapter throws on bilingual creation).
   */
  adapterMode?: StorageMode;
}

/**
 * The `startChooser` catalog key for the one description of what picking a
 * mode commits you to (spec 065 FR-002 / finding `P0-3`).
 *
 * Spec 070 T-07 turned this from a function returning the sentence into one
 * returning its key. The invariant it exists to protect is unchanged — both
 * surfaces still resolve the *same* message — and moving the copy to the
 * catalog is what lets the Kriolu version inherit that guarantee too.
 *
 * Exported and shared because the modal and the empty-state hero in `Home.tsx`
 * previously carried hand-written copy that said opposite things — the modal
 * "you can convert between the two later", the hero "a draft keeps its kind,
 * you can't switch between the two later". The hero was the wrong one, and
 * neither was storage-mode aware.
 */
export function startCopyKeyForMode(
  adapterMode: StorageMode
): "leadFs" | "leadIdb" {
  return adapterMode === "fs" ? "leadFs" : "leadIdb";
}

/**
 * The modal. Two equal cards + a secondary footer that hosts the previous
 * caret-menu actions (Open folder… / Import .papia.json…). Esc / backdrop
 * click dismiss via the `Modal` shell.
 */
export function StartChooser({
  open,
  onClose,
  onPick,
  onImport,
  isImporting,
  onOpenFolder,
  openFolderDisabledReason,
  adapterMode = "idb",
}: StartChooserProps): ReactNode {
  const t = useTranslations("startChooser");
  const tCommon = useTranslations("common");
  const titleId = useId();
  const descId = useId();

  const handlePick = (mode: BundleMode) => {
    onPick(mode);
    onClose();
  };

  const folderDisabled = !onOpenFolder || Boolean(openFolderDisabledReason);
  const folderTitle = folderDisabled
    ? (openFolderDisabledReason ?? t("fsUnsupported"))
    : undefined;

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      describedBy={descId}
      className="w-full max-w-[640px] rounded-xl border border-border bg-background p-6 shadow-xl sm:p-7"
    >
      <h2
        id={titleId}
        className="text-base font-bold text-foreground"
        data-testid="start-chooser-title"
      >
        {t("heading")}
      </h2>
      <p
        id={descId}
        className="mt-1.5 text-[12px] leading-relaxed text-foreground-muted"
      >
        {t(startCopyKeyForMode(adapterMode))}
      </p>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <ChoiceCard
          mode="monolingual"
          onPick={handlePick}
          adapterMode={adapterMode}
        />
        <ChoiceCard
          mode="bilingual"
          onPick={handlePick}
          adapterMode={adapterMode}
        />
      </div>

      <div className="my-5 border-t border-border" />

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={async () => {
            if (folderDisabled) return;
            try {
              await onOpenFolder?.();
            } catch {
              // User cancel / picker error — keep modal open so they
              // can retry or pick a different create flow.
              return;
            }
            onClose();
          }}
          disabled={folderDisabled}
          title={folderTitle}
          className={cn(
            "inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-[12px] font-medium transition-all",
            folderDisabled
              ? "cursor-not-allowed text-foreground-faint"
              : "text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
          )}
          data-testid="start-chooser-open-folder"
        >
          <FolderOpen className="h-4 w-4" aria-hidden="true" />
          {t("openFolder")}
        </button>
        <button
          type="button"
          onClick={() => {
            onImport();
            onClose();
          }}
          disabled={isImporting}
          className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-[12px] font-medium text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
          data-testid="start-chooser-import"
        >
          {isImporting ? (
            <Spinner className="h-4 w-4" />
          ) : (
            <Upload className="h-4 w-4" aria-hidden="true" />
          )}
          {isImporting ? tCommon("importing") : tCommon("importPapiaJson")}
        </button>
      </div>
    </Modal>
  );
}

/**
 * The trigger button in the header. Split `[+ New] [▾]` cluster per the
 * Proofread v2 design handoff. Both halves open the chooser — the caret is a
 * visual cue (matches the prototype's `.btn-new-caret`), not a separate
 * dropdown menu, so the choice flow stays funneled through one explicit
 * modal. Hidden on mobile; the bottom-right `+` FAB in `Home.tsx` covers
 * thumb-reach creation when the header collapses.
 */
export function StartChooserTrigger({
  onClick,
}: {
  onClick: () => void;
}): ReactNode {
  const t = useTranslations("startChooser");
  const tHome = useTranslations("home");
  return (
    <div className="hidden sm:inline-flex" data-testid="new-bundle-trigger">
      <button
        type="button"
        aria-label={tHome("newDocument")}
        onClick={onClick}
        className="inline-flex h-[38px] items-center gap-2 rounded-l-md bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover"
      >
        <Plus className="h-4 w-4" aria-hidden="true" strokeWidth={2.2} />
        {t("newButton")}
      </button>
      <button
        type="button"
        aria-label={t("newOptions")}
        onClick={onClick}
        className="inline-flex h-[38px] items-center rounded-r-md border-l border-primary-foreground/25 bg-primary px-2 text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover"
      >
        <ChevronDown
          className="h-3.5 w-3.5"
          aria-hidden="true"
          strokeWidth={2.2}
        />
      </button>
    </div>
  );
}
