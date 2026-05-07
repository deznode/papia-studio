"use client";

import type { ReactNode } from "react";
import type { StorageMode } from "@/components/storage/StorageModeProvider";

interface OpenFolderButtonProps {
  onClick: () => void;
  /** Optional override label for narrow viewports. */
  label?: string;
}

/**
 * Compact "Open folder" CTA. Caller is responsible for hiding it when
 * `isFilesystemModeAvailable()` returns `false`.
 */
export function OpenFolderButton({
  onClick,
  label = "Open folder",
}: OpenFolderButtonProps): ReactNode {
  return (
    <button
      onClick={onClick}
      className="hidden min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-semibold whitespace-nowrap text-foreground-muted transition-all hover:bg-background-secondary sm:flex sm:px-4"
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
          d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"
        />
      </svg>
      <span>{label}</span>
    </button>
  );
}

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
  const isFs = mode === "fs";
  const showReopen =
    !isFs &&
    fsAvailable &&
    Boolean(savedDirectoryName) &&
    Boolean(onReopenFolder);

  if (!fsAvailable) {
    return (
      <div className="mb-6 flex items-start gap-3 rounded-md border border-border bg-background-secondary px-4 py-3 text-[12px] leading-relaxed text-foreground-muted">
        <span aria-hidden className="mt-0.5">
          💾
        </span>
        <p>
          Filesystem mode requires a Chromium browser. Your bundles are safe in
          browser storage.
        </p>
      </div>
    );
  }

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-background-secondary px-4 py-2 text-[12px] text-foreground-muted">
      <div className="flex items-center gap-2">
        <span aria-hidden>{isFs ? "📁" : "💾"}</span>
        <span>
          {isFs ? (
            <>
              <span className="font-medium text-foreground">
                {directoryName ?? "(folder)"}
              </span>{" "}
              <span className="text-foreground-faint">— files on disk</span>
            </>
          ) : (
            <>
              <span className="font-medium text-foreground">
                Browser storage
              </span>{" "}
              <span className="text-foreground-faint">
                — bundles live in IndexedDB
              </span>
            </>
          )}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {showReopen && (
          <button
            onClick={onReopenFolder}
            className="flex items-center gap-1.5 rounded border border-border bg-background px-2 py-1 text-[11px] font-semibold text-foreground transition-all hover:bg-background-tertiary"
            title={`Re-grant permission for "${savedDirectoryName}" and switch to filesystem mode`}
          >
            <span aria-hidden>📁</span>
            Reopen &ldquo;{savedDirectoryName}&rdquo;
          </button>
        )}
        {!isFs && (
          <label className="flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-[11px] font-medium hover:bg-background-tertiary">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={onToggleShowArchived}
              className="h-3.5 w-3.5"
            />
            Show archived
          </label>
        )}
        {isFs && (
          <button
            onClick={onSwitchToIdb}
            className="rounded border border-border px-2 py-1 text-[11px] font-bold text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
          >
            Switch to browser storage
          </button>
        )}
      </div>
    </div>
  );
}
