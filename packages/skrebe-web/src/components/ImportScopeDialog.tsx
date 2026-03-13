'use client';

import { useEffect, useState } from 'react';

type GlossaryScope = 'global' | 'bundle';

interface ImportScopeDialogProps {
  onConfirm: (scope: GlossaryScope) => void;
  onCancel: () => void;
}

/**
 * ImportScopeDialog - Scope picker shown before glossary CSV/JSON import.
 * Reuses the same pill-toggle UI from GlossaryEntryForm.
 */
export function ImportScopeDialog({ onConfirm, onCancel }: ImportScopeDialogProps) {
  const [scope, setScope] = useState<GlossaryScope>('global');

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
        onClick={onCancel}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose import destination"
        className="relative bg-background border border-border rounded-lg shadow-xl p-6 w-96 max-w-[90vw]"
      >
        <h3 className="text-sm font-bold text-foreground">Import Glossary</h3>
        <p className="mt-2 text-[12px] text-foreground-muted">
          Where should imported entries be stored?
        </p>

        {/* Scope toggle (same markup as GlossaryEntryForm) */}
        <div className="mt-3 flex h-8 w-full items-center rounded-lg bg-background-tertiary p-1">
          <button
            type="button"
            onClick={() => setScope('global')}
            className={`flex h-full grow items-center justify-center gap-1.5 rounded-md px-2 text-[11px] font-semibold transition-all ${
              scope === 'global'
                ? 'bg-background shadow-sm text-primary'
                : 'text-foreground-muted hover:text-foreground'
            }`}
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            All documents
          </button>
          <button
            type="button"
            onClick={() => setScope('bundle')}
            className={`flex h-full grow items-center justify-center gap-1.5 rounded-md px-2 text-[11px] font-semibold transition-all ${
              scope === 'bundle'
                ? 'bg-background shadow-sm text-primary'
                : 'text-foreground-muted hover:text-foreground'
            }`}
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            This document only
          </button>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-3 py-1.5 text-[11px] font-bold text-foreground-muted hover:text-foreground hover:bg-background-tertiary rounded-md transition-all border border-border"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(scope)}
            className="px-4 py-1.5 text-[11px] font-bold rounded-md transition-all shadow-sm bg-primary text-primary-foreground hover:bg-primary-hover"
          >
            Choose File…
          </button>
        </div>
      </div>
    </div>
  );
}
