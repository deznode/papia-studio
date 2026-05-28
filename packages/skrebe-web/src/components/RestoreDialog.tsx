"use client";

import { useId } from "react";
import type { Version } from "@papia/text-core";
import { Modal } from "@/components/ui/Modal";

interface RestoreDialogProps {
  version: Version;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * RestoreDialog - Lightweight confirmation overlay for version restore,
 * built on the shared <Modal> shell.
 */
export function RestoreDialog({
  version,
  onConfirm,
  onCancel,
}: RestoreDialogProps) {
  const titleId = useId();

  const label = version.message ?? "Auto-save";
  const timestamp = new Date(version.timestamp).toLocaleString();

  return (
    <Modal
      open
      onClose={onCancel}
      labelledBy={titleId}
      className="w-96 max-w-[90vw] rounded-lg border border-border bg-background p-6 shadow-xl"
    >
      <h3 id={titleId} className="text-sm font-bold text-foreground">
        Restore Version?
      </h3>

      <div className="mt-3 space-y-2">
        <div className="flex items-center gap-2">
          <div className="size-2 rounded-full bg-primary" />
          <span className="text-[13px] font-medium text-foreground">
            {label}
          </span>
        </div>
        <p className="text-[11px] text-foreground-muted">{timestamp}</p>
      </div>

      <p className="mt-4 text-[12px] leading-relaxed text-foreground-muted">
        Your current work will be saved as a snapshot before restoring. You can
        always undo this action.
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
          className="rounded-md bg-primary px-4 py-1.5 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover"
        >
          Restore
        </button>
      </div>
    </Modal>
  );
}
