"use client";

import { useState, useEffect } from "react";
import type { Version } from "@papia/text-core";
import type { DiffSegment } from "@/hooks/useVersionHistory";
import { VersionRow } from "./VersionRow";
import { InlineDiff } from "./InlineDiff";
import { RestoreDialog } from "./RestoreDialog";

interface VersionHistoryPanelProps {
  versions: Version[];
  selectedVersionId: string | null;
  targetDiff: DiffSegment[] | null;
  sourceDiff: DiffSegment[] | null;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  onSelectVersion: (versionId: string | null) => void;
  onCreateSnapshot: () => void;
  onRenameVersion: (versionId: string, message: string) => void;
  onRestoreVersion: (versionId: string) => void;
  onDeleteVersion: (versionId: string) => void;
  /** When true, hides panel chrome (header, kbd hints) for use inside a BottomSheet */
  embedded?: boolean;
}

/**
 * VersionHistoryPanel - Collapsible right panel for version history
 *
 * Mirrors IssuesPanel structure: aside → header → content → footer
 */
export function VersionHistoryPanel({
  versions,
  selectedVersionId,
  targetDiff,
  sourceDiff,
  isExpanded,
  onToggleExpanded,
  onSelectVersion,
  onCreateSnapshot,
  onRenameVersion,
  onRestoreVersion,
  onDeleteVersion,
  embedded = false,
}: VersionHistoryPanelProps) {
  const [restoreTarget, setRestoreTarget] = useState<Version | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Version | null>(null);

  const handleRestore = (version: Version) => {
    setRestoreTarget(version);
  };

  const handleConfirmRestore = () => {
    if (restoreTarget) {
      onRestoreVersion(restoreTarget.id);
      setRestoreTarget(null);
    }
  };

  const handleDelete = (version: Version) => {
    setDeleteTarget(version);
  };

  const handleConfirmDelete = () => {
    if (deleteTarget) {
      onDeleteVersion(deleteTarget.id);
      setDeleteTarget(null);
    }
  };

  const Wrapper = embedded ? "div" : "aside";

  return (
    <>
      <Wrapper
        className={
          embedded
            ? "flex flex-1 flex-col overflow-hidden bg-background"
            : `flex shrink-0 flex-col border-l border-border bg-background transition-all duration-200 ${
                isExpanded ? "w-80" : "w-0 border-l-0"
              } overflow-hidden`
        }
      >
        {/* Header — hidden when embedded (BottomSheet provides title + actions) */}
        {!embedded && (
          <div className="flex h-9 shrink-0 items-center justify-between border-b border-border px-4">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold tracking-wider text-foreground-faint uppercase">
                History
              </span>
              {versions.length > 0 && (
                <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-foreground-faint/15 px-1 text-[10px] font-bold text-foreground-muted">
                  {versions.length}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {/* Snapshot button */}
              <button
                onClick={onCreateSnapshot}
                className="rounded p-1 text-foreground-muted transition-colors hover:bg-background-secondary hover:text-foreground"
                title="Create snapshot"
                aria-label="Create snapshot"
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
              {/* Close button */}
              <button
                onClick={onToggleExpanded}
                className="rounded p-1 text-foreground-muted transition-colors hover:bg-background-secondary hover:text-foreground"
                title="Collapse panel"
                aria-label="Collapse panel"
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
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          </div>
        )}

        {/* Diff viewer (when version selected) */}
        {selectedVersionId && (targetDiff || sourceDiff) && (
          <div className="max-h-[320px] shrink-0 space-y-3 overflow-y-auto border-b border-border px-3 py-3">
            {targetDiff && (
              <InlineDiff segments={targetDiff} label="Target (Kriolu)" />
            )}
            {sourceDiff && (
              <InlineDiff segments={sourceDiff} label="Source (English)" />
            )}
          </div>
        )}

        {/* Version list or empty state */}
        <div className="flex-1 overflow-y-auto">
          {versions.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-background-tertiary">
                <svg
                  className="h-5 w-5 text-foreground-muted"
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
              </div>
              <p className="text-sm font-medium text-foreground-muted">
                No versions yet
              </p>
              <p className="mt-1 text-[11px] text-foreground-faint">
                Press{" "}
                <kbd className="rounded border border-border bg-background-tertiary px-1 py-0.5 text-[9px]">
                  &#8984;S
                </kbd>{" "}
                to save a version
              </p>
            </div>
          ) : (
            versions.map((version) => (
              <VersionRow
                key={version.id}
                version={version}
                isSelected={version.id === selectedVersionId}
                onSelect={() =>
                  onSelectVersion(
                    version.id === selectedVersionId ? null : version.id
                  )
                }
                onRename={(message) => onRenameVersion(version.id, message)}
                onRestore={() => handleRestore(version)}
                onDelete={() => handleDelete(version)}
              />
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex h-10 shrink-0 items-center justify-between border-t border-border bg-background-secondary/50 px-4">
          <span className="text-[10px] font-medium text-foreground-faint">
            {versions.length} version{versions.length !== 1 ? "s" : ""}
          </span>
          {!embedded && (
            <span className="text-[10px] font-medium text-foreground-faint">
              <kbd className="rounded border border-border bg-background-tertiary px-1 py-0.5 text-[9px]">
                &#8984;&#8679;H
              </kbd>{" "}
              toggle
            </span>
          )}
        </div>
      </Wrapper>

      {/* Restore confirmation dialog */}
      {restoreTarget && (
        <RestoreDialog
          version={restoreTarget}
          onConfirm={handleConfirmRestore}
          onCancel={() => setRestoreTarget(null)}
        />
      )}

      {/* Delete confirmation dialog */}
      {deleteTarget && (
        <DeleteVersionDialog
          version={deleteTarget}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </>
  );
}

/**
 * DeleteVersionDialog - Confirmation overlay for version deletion
 *
 * Follows RestoreDialog pattern with destructive button styling.
 */
function DeleteVersionDialog({
  version,
  onConfirm,
  onCancel,
}: {
  version: Version;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  const label = version.message ?? "Auto-save";
  const timestamp = new Date(version.timestamp).toLocaleString();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
        onClick={onCancel}
      />

      {/* Dialog card */}
      <div className="relative w-96 max-w-[90vw] rounded-lg border border-border bg-background p-6 shadow-xl">
        <h3 className="text-sm font-bold text-foreground">Delete Version?</h3>

        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-2">
            <div className="size-2 rounded-full bg-destructive" />
            <span className="text-[13px] font-medium text-foreground">
              {label}
            </span>
          </div>
          <p className="text-[11px] text-foreground-muted">{timestamp}</p>
        </div>

        <p className="mt-4 text-[12px] leading-relaxed text-foreground-muted">
          This version will be permanently deleted. This action cannot be
          undone.
        </p>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded-md border border-border px-3 py-1.5 text-[11px] font-bold text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="rounded-md bg-destructive px-4 py-1.5 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-destructive/90"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
