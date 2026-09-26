"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { StorageMode } from "@/components/storage/StorageModeProvider";

interface StorageModeBarProps {
  mode: StorageMode;
  /** Display name for the picked directory in FS mode (e.g., "papers"). */
  directoryName?: string;
  /** Whether the runtime exposes the File System Access API. */
  fsAvailable: boolean;
  /** "Show archived" toggle state (IDB mode only). */
  showArchived: boolean;
  onToggleShowArchived: () => void;
  /** Called when the user clicks "Switch to Browser Storage" (FS mode only). */
  onSwitchToIdb: () => void;
  /**
   * Display name of a previously saved folder handle (IDB mode only). When
   * present, the bar surfaces a one-click "Reopen <name>" CTA that
   * re-grants permission without re-walking the picker dialog.
   */
  savedDirectoryName?: string | null;
  /** Click handler for the "Reopen <name>" CTA. */
  onReopenFolder?: () => void;
}

/**
 * Banner that surfaces the active storage mode, switch / open actions, and a
 * non-Chromium fallback notice when the File System Access API is missing.
 *
 * Renders nothing when in IDB mode on a Chromium browser unless the user
 * has at least one of: archived bundles, mode-switch state — keeping the
 * default home page chrome quiet for the common case.
 */
export function StorageModeBar({
  mode,
  directoryName,
  fsAvailable,
  showArchived,
  onToggleShowArchived,
  onSwitchToIdb,
  savedDirectoryName,
  onReopenFolder,
}: StorageModeBarProps): ReactNode {
  const t = useTranslations("storage");
  const isFs = mode === "fs";
  // The saved folder's name when the Reopen CTA should show, else nothing.
  // Folding the condition into the value narrows it to `string` below.
  const reopenName =
    !isFs && fsAvailable && onReopenFolder ? savedDirectoryName : null;

  if (!fsAvailable) {
    return (
      <div className="mb-6 flex items-start gap-3 rounded-lg border border-border bg-background-secondary px-4 py-3 text-[13px] leading-relaxed text-foreground-muted">
        <span aria-hidden className="mt-0.5">
          💾
        </span>
        <p>{t("fsRequiresChromium")}</p>
      </div>
    );
  }

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background-secondary px-4 py-3 text-[13px] text-foreground-muted">
      <div className="flex items-center gap-2">
        <span aria-hidden>{isFs ? "📁" : "💾"}</span>
        <span>
          {isFs ? (
            <>
              <span className="font-medium text-foreground">
                {directoryName ?? t("folderFallback")}
              </span>{" "}
              <span className="text-foreground-faint">{t("filesOnDisk")}</span>
            </>
          ) : (
            <>
              <span className="font-medium text-foreground">
                {t("browserStorage")}
              </span>{" "}
              <span className="text-foreground-faint">
                {t("savedToDevice")}
              </span>
            </>
          )}
        </span>
      </div>

      <div className="flex items-center gap-3">
        {reopenName ? (
          <button
            onClick={onReopenFolder}
            className="flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-[13px] font-medium text-foreground transition-all hover:bg-background-tertiary"
            title={t("reopenFolderTitle", { name: reopenName })}
          >
            <span aria-hidden>📁</span>
            {t("reopenFolder", { name: reopenName })}
          </button>
        ) : null}
        {!isFs && (
          <label className="flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium hover:bg-background-tertiary">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={onToggleShowArchived}
              className="h-3.5 w-3.5 accent-primary"
            />
            {t("showArchived")}
          </label>
        )}
        {isFs && (
          <button
            onClick={onSwitchToIdb}
            className="rounded-md border border-border px-3 py-1.5 text-[13px] font-medium text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
          >
            {t("switchToBrowserStorage")}
          </button>
        )}
      </div>
    </div>
  );
}
