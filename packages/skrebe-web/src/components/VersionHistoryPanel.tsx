'use client';

import { useState, useEffect } from 'react';
import type { Version } from '@papia/text-core';
import type { DiffSegment } from '@/hooks/useVersionHistory';
import { VersionRow } from './VersionRow';
import { InlineDiff } from './InlineDiff';
import { RestoreDialog } from './RestoreDialog';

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

  const Wrapper = embedded ? 'div' : 'aside';

  return (
    <>
      <Wrapper
        className={embedded
          ? 'flex flex-col flex-1 bg-background overflow-hidden'
          : `flex flex-col border-l border-border bg-background shrink-0 transition-all duration-200 ${
              isExpanded ? 'w-80' : 'w-0 border-l-0'
            } overflow-hidden`
        }
      >
        {/* Header — hidden when embedded (BottomSheet provides title + actions) */}
        {!embedded && (
        <div className="flex items-center justify-between h-9 px-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-foreground-faint">
              History
            </span>
            {versions.length > 0 && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-foreground-faint/15 text-[10px] font-bold text-foreground-muted">
                {versions.length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {/* Snapshot button */}
            <button
              onClick={onCreateSnapshot}
              className="p-1 text-foreground-muted hover:text-foreground hover:bg-background-secondary rounded transition-colors"
              title="Create snapshot"
              aria-label="Create snapshot"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
            {/* Close button */}
            <button
              onClick={onToggleExpanded}
              className="p-1 text-foreground-muted hover:text-foreground hover:bg-background-secondary rounded transition-colors"
              title="Collapse panel"
              aria-label="Collapse panel"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
        )}

        {/* Diff viewer (when version selected) */}
        {selectedVersionId && (targetDiff || sourceDiff) && (
          <div className="px-3 py-3 border-b border-border space-y-3 shrink-0 max-h-[320px] overflow-y-auto">
            {targetDiff && <InlineDiff segments={targetDiff} label="Target (Kriolu)" />}
            {sourceDiff && <InlineDiff segments={sourceDiff} label="Source (English)" />}
          </div>
        )}

        {/* Version list or empty state */}
        <div className="flex-1 overflow-y-auto">
          {versions.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 px-6 text-center">
              <div className="w-10 h-10 rounded-full bg-background-tertiary flex items-center justify-center mb-3">
                <svg className="w-5 h-5 text-foreground-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="text-sm font-medium text-foreground-muted">No versions yet</p>
              <p className="text-[11px] text-foreground-faint mt-1">
                Press <kbd className="px-1 py-0.5 bg-background-tertiary rounded text-[9px] border border-border">&#8984;S</kbd> to save a version
              </p>
            </div>
          ) : (
            versions.map((version) => (
              <VersionRow
                key={version.id}
                version={version}
                isSelected={version.id === selectedVersionId}
                onSelect={() =>
                  onSelectVersion(version.id === selectedVersionId ? null : version.id)
                }
                onRename={(message) => onRenameVersion(version.id, message)}
                onRestore={() => handleRestore(version)}
                onDelete={() => handleDelete(version)}
              />
            ))
          )}
        </div>

        {/* Footer */}
        <div className="h-10 px-4 border-t border-border flex items-center justify-between bg-background-secondary/50 shrink-0">
          <span className="text-[10px] font-medium text-foreground-faint">
            {versions.length} version{versions.length !== 1 ? 's' : ''}
          </span>
          {!embedded && (
          <span className="text-[10px] font-medium text-foreground-faint">
            <kbd className="px-1 py-0.5 bg-background-tertiary rounded text-[9px] border border-border">&#8984;&#8679;H</kbd>
            {' '}toggle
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
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  const label = version.message ?? 'Auto-save';
  const timestamp = new Date(version.timestamp).toLocaleString();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
        onClick={onCancel}
      />

      {/* Dialog card */}
      <div className="relative bg-background border border-border rounded-lg shadow-xl p-6 w-96 max-w-[90vw]">
        <h3 className="text-sm font-bold text-foreground">
          Delete Version?
        </h3>

        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-2">
            <div className="size-2 rounded-full bg-destructive" />
            <span className="text-[13px] font-medium text-foreground">{label}</span>
          </div>
          <p className="text-[11px] text-foreground-muted">{timestamp}</p>
        </div>

        <p className="mt-4 text-[12px] text-foreground-muted leading-relaxed">
          This version will be permanently deleted. This action cannot be undone.
        </p>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-3 py-1.5 text-[11px] font-bold text-foreground-muted hover:text-foreground hover:bg-background-tertiary rounded-md transition-all border border-border"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-1.5 text-[11px] font-bold bg-destructive text-primary-foreground hover:bg-destructive/90 rounded-md transition-all shadow-sm"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
