"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import type { Version } from "@papia/text-core";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import type { DiffSegment } from "@papia/skrebe-editor";
import { Plus } from "lucide-react";
import { VersionRow } from "./VersionRow";
import { InlineDiff } from "./InlineDiff";
import { RestoreDialog } from "./RestoreDialog";
import {
  PanelCloseButton,
  PanelHeader,
  PanelIconButton,
} from "@/components/ui/PanelHeader";
import { PanelFooter, PanelKbdHint } from "@/components/ui/PanelFooter";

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
  const t = useTranslations("versionHistory");
  const tPanels = useTranslations("panels");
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
            : `flex shrink-0 flex-col overflow-hidden border-l border-border bg-background ${
                isExpanded ? "w-full flex-1" : "hidden"
              }`
        }
      >
        {/* Header — hidden when embedded (BottomSheet provides title + actions) */}
        {!embedded && (
          <PanelHeader title={tPanels("history")} count={versions.length}>
            <PanelIconButton
              onClick={onCreateSnapshot}
              label={t("createSnapshot")}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </PanelIconButton>
            <PanelCloseButton
              onClick={onToggleExpanded}
              label={tPanels("collapse", { panel: tPanels("history") })}
            />
          </PanelHeader>
        )}

        {/* Diff viewer (when version selected) */}
        {selectedVersionId && (targetDiff || sourceDiff) && (
          <div className="max-h-[320px] shrink-0 space-y-3 overflow-y-auto border-b border-border px-3 py-3">
            {targetDiff && (
              <InlineDiff segments={targetDiff} label={t("targetDiffLabel")} />
            )}
            {sourceDiff && (
              <InlineDiff segments={sourceDiff} label={t("sourceDiffLabel")} />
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
                {t("empty")}
              </p>
              <p className="mt-1 text-[11px] text-foreground-faint">
                {t.rich("emptyHint", {
                  kbd: (chunks) => (
                    <kbd className="rounded border border-border bg-background-tertiary px-1 py-0.5 text-[9px]">
                      {chunks}
                    </kbd>
                  ),
                })}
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
        <PanelFooter label={t("versionCount", { count: versions.length })}>
          {!embedded && (
            <PanelKbdHint keys="⌘⇧H" action={tPanels("toggleHint")} />
          )}
        </PanelFooter>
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
  const t = useTranslations("versionHistory");
  const tCommon = useTranslations("common");
  const format = useLocaleFormat();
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

  const label = version.message ?? t("autoSave");
  const timestamp = format.dateTime(version.timestamp, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
        onClick={onCancel}
      />

      {/* Dialog card */}
      <div className="relative w-96 max-w-[90vw] rounded-lg border border-border bg-background p-6 shadow-xl">
        <h3 className="text-sm font-bold text-foreground">
          {t("deleteTitle")}
        </h3>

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
          {t("deleteConfirm")}
        </p>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded-md border border-border px-3 py-1.5 text-[11px] font-bold text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
          >
            {tCommon("cancel")}
          </button>
          <button
            onClick={onConfirm}
            className="rounded-md bg-destructive px-4 py-1.5 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-destructive/90"
          >
            {tCommon("delete")}
          </button>
        </div>
      </div>
    </div>
  );
}
