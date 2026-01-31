'use client';

import { useEffect } from 'react';
import type { Version } from '@papia/text-core';

interface RestoreDialogProps {
  version: Version;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * RestoreDialog - Lightweight confirmation overlay for version restore
 *
 * No modal library — simple fixed overlay with centered card.
 */
export function RestoreDialog({ version, onConfirm, onCancel }: RestoreDialogProps) {
  // Escape key dismisses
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
          Restore Version?
        </h3>

        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-2">
            <div className="size-2 rounded-full bg-primary" />
            <span className="text-[13px] font-medium text-foreground">{label}</span>
          </div>
          <p className="text-[11px] text-foreground-muted">{timestamp}</p>
        </div>

        <p className="mt-4 text-[12px] text-foreground-muted leading-relaxed">
          Your current work will be saved as a snapshot before restoring.
          You can always undo this action.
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
            className="px-4 py-1.5 text-[11px] font-bold bg-primary text-primary-foreground hover:bg-primary-hover rounded-md transition-all shadow-sm"
          >
            Restore
          </button>
        </div>
      </div>
    </div>
  );
}
