'use client';

import type { DocumentBundle, CheckSummary } from '@papia/text-core';
import type { Variant } from '@/types';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/** Get badge styling based on check summary severity */
function getCheckBadgeStyle(summary: CheckSummary): string {
  if (summary.errors > 0) return 'bg-destructive/10 text-destructive';
  if (summary.warnings > 0) return 'bg-warning/10 text-warning';
  return 'bg-primary/10 text-primary';
}

function CheckSummaryBadge({ summary }: { summary: CheckSummary }) {
  return (
    <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold ${getCheckBadgeStyle(summary)}`}>
      {summary.total}
    </span>
  );
}

interface HeaderProps {
  bundle: DocumentBundle;
  onTitleChange: (val: string) => void;
  onSave: () => void;
  onExport: () => void;
  variant: Variant;
  onVariantChange: (v: Variant) => void;
  saveStatus: SaveStatus;
  onBack: () => void;
  /** Handler to manually trigger quality checks */
  onRunChecks?: () => void;
  /** Whether quality checks are currently running */
  isChecking?: boolean;
  /** Summary of quality check results */
  checkSummary?: CheckSummary | null;
  /** Handler to toggle version history panel */
  onToggleHistory?: () => void;
  /** Handler to toggle glossary panel */
  onToggleGlossary?: () => void;
  /** Whether there are unsaved changes */
  isDirty?: boolean;
}

export function Header({
  bundle,
  onTitleChange,
  onSave,
  onExport,
  variant,
  onVariantChange,
  saveStatus,
  onBack,
  onRunChecks,
  isChecking,
  checkSummary,
  onToggleHistory,
  onToggleGlossary,
  isDirty,
}: HeaderProps) {
  return (
    <header className="h-14 border-b border-border flex items-center justify-between px-6 bg-background shrink-0 select-none">
      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          className="p-1.5 hover:bg-background-tertiary rounded-md text-foreground-muted hover:text-foreground transition-colors"
          title="Back to Dashboard"
          aria-label="Back to Dashboard"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>
        <div className="h-4 w-px bg-border"></div>
        <div className="flex items-center gap-3">
          <svg className="w-4 h-4 text-foreground-faint" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <input
            value={bundle.meta.title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Untitled Document"
            className="text-sm font-bold text-foreground bg-transparent focus:outline-none border-b border-transparent hover:border-border focus:border-primary transition-colors w-64 py-0.5"
          />
          {isDirty && (
            <div className="w-2 h-2 rounded-full bg-warning" title="Unsaved changes" />
          )}
        </div>
        <div className="h-4 w-px bg-border"></div>
        <div className="flex items-center gap-1 bg-background-tertiary p-1 rounded-lg border border-border">
          <button
            onClick={() => onVariantChange('Sotavento')}
            className={`px-3 py-1 text-[10px] font-bold rounded-md transition-all ${
              variant === 'Sotavento'
                ? 'bg-background text-primary shadow-lig-sm border border-border'
                : 'text-foreground-faint hover:text-foreground'
            }`}
          >
            Sotavento
          </button>
          <button
            onClick={() => onVariantChange('Barlavento')}
            className={`px-3 py-1 text-[10px] font-bold rounded-md transition-all ${
              variant === 'Barlavento'
                ? 'bg-background text-primary shadow-lig-sm border border-border'
                : 'text-foreground-faint hover:text-foreground'
            }`}
          >
            Barlavento
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Check my Kriolu button with summary badge */}
        {onRunChecks && (
          <button
            onClick={onRunChecks}
            disabled={isChecking}
            className={`flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold rounded-md transition-all border ${
              isChecking
                ? 'text-foreground-faint bg-background-tertiary border-border cursor-not-allowed'
                : 'text-foreground-muted hover:text-foreground hover:bg-background-tertiary border-border'
            }`}
          >
            {isChecking ? (
              <>
                <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Checking...
              </>
            ) : (
              <>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Check my Kriolu
                {checkSummary && checkSummary.total > 0 && (
                  <CheckSummaryBadge summary={checkSummary} />
                )}
              </>
            )}
          </button>
        )}

        {/* Glossary toggle */}
        {onToggleGlossary && (
          <button
            onClick={onToggleGlossary}
            className="flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold text-foreground-muted hover:text-foreground hover:bg-background-tertiary rounded-md transition-all border border-border"
            title="Glossary (Cmd+Shift+G)"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            Glossary
          </button>
        )}

        {/* Version history toggle */}
        {onToggleHistory && (
          <button
            onClick={onToggleHistory}
            className="flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold text-foreground-muted hover:text-foreground hover:bg-background-tertiary rounded-md transition-all border border-border"
            title="Version History (Cmd+Shift+H)"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            History
          </button>
        )}

        <div aria-live="polite" aria-atomic="true" className="flex items-center">
          {saveStatus === 'saving' && (
            <div className="flex items-center gap-2 px-3 py-1 bg-foreground-faint/10 text-foreground-muted rounded-full text-[10px] font-bold border border-border">
              <svg className="w-3 h-3 animate-spin" aria-hidden="true" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Saving...
            </div>
          )}
          {saveStatus === 'saved' && (
            <div className="flex items-center gap-2 px-3 py-1 bg-success/10 text-success rounded-full text-[10px] font-bold border border-success/20 animate-in fade-in zoom-in duration-300">
              <div className="w-1 h-1 bg-success rounded-full" aria-hidden="true"></div>
              Saved
            </div>
          )}
          {saveStatus === 'error' && (
            <div className="flex items-center gap-2 px-3 py-1 bg-destructive/10 text-destructive rounded-full text-[10px] font-bold border border-destructive/20">
              <svg className="w-3 h-3" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              Error saving
            </div>
          )}
        </div>
        <button
          onClick={onSave}
          className="flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold text-foreground-muted hover:text-foreground hover:bg-background-tertiary rounded-md transition-all border border-border"
          aria-label="Save Changes"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
          </svg>
          Save Changes
        </button>
        <button
          onClick={onExport}
          className="flex items-center gap-2 px-4 py-1.5 text-[11px] font-bold bg-primary text-primary-foreground hover:bg-primary-hover rounded-md transition-all shadow-lig-sm"
          aria-label="Export Markdown"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          Export Markdown
        </button>
      </div>
    </header>
  );
}
