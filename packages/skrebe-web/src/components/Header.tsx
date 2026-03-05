'use client';

import { useState, useEffect, useRef } from 'react';
import type { DocumentBundle, CheckSummary } from '@papia/text-core';
import type { Variant } from '@/types';
import { useIsMobile } from '@/hooks/useIsMobile';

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

function variantButtonClass(isActive: boolean): string {
  if (isActive) {
    return 'px-3 py-1 text-[10px] font-bold rounded-md transition-all bg-background text-primary shadow-sm border border-border';
  }
  return 'px-3 py-1 text-[10px] font-bold rounded-md transition-all text-foreground-faint hover:text-foreground';
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  if (status === 'saving') {
    return (
      <div className="flex items-center gap-1.5 px-2 py-1 bg-foreground-faint/10 text-foreground-muted rounded-full text-[10px] font-bold border border-border">
        <svg className="w-3 h-3 animate-spin" aria-hidden="true" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      </div>
    );
  }
  if (status === 'saved') {
    return (
      <div className="flex items-center gap-1.5 px-2 py-1 bg-success/10 text-success rounded-full text-[10px] font-bold border border-success/20">
        <div className="w-1.5 h-1.5 bg-success rounded-full" aria-hidden="true" />
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="flex items-center gap-1.5 px-2 py-1 bg-destructive/10 text-destructive rounded-full text-[10px] font-bold border border-destructive/20">
        <svg className="w-3 h-3" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01" />
        </svg>
      </div>
    );
  }
  return null;
}

function OverflowMenu({
  onRunChecks,
  isChecking,
  checkSummary,
  onToggleGlossary,
  onToggleHistory,
  onExport,
  onSave,
  variant,
  onVariantChange,
}: {
  onRunChecks?: () => void;
  isChecking?: boolean;
  checkSummary?: CheckSummary | null;
  onToggleGlossary?: () => void;
  onToggleHistory?: () => void;
  onExport: () => void;
  onSave: () => void;
  variant: Variant;
  onVariantChange: (v: Variant) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    if (!isOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [isOpen]);

  const menuItemClass = 'w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium text-foreground-muted hover:text-foreground hover:bg-background-tertiary transition-colors text-left';

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-center min-w-[44px] min-h-[44px] text-foreground-muted hover:text-foreground hover:bg-background-tertiary rounded-md transition-colors"
        aria-label="More actions"
      >
        {/* Kebab icon */}
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1 w-56 bg-background border border-border rounded-lg shadow-xl z-50 py-1">
          {onRunChecks && (
            <button
              onClick={() => { onRunChecks(); setIsOpen(false); }}
              disabled={isChecking}
              className={menuItemClass}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {isChecking ? 'Checking...' : 'Check my Kriolu'}
              {checkSummary && checkSummary.total > 0 && <CheckSummaryBadge summary={checkSummary} />}
            </button>
          )}

          {onToggleGlossary && (
            <button onClick={() => { onToggleGlossary(); setIsOpen(false); }} className={menuItemClass}>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
              Glossary
            </button>
          )}

          {onToggleHistory && (
            <button onClick={() => { onToggleHistory(); setIsOpen(false); }} className={menuItemClass}>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              History
            </button>
          )}

          <button onClick={() => { onExport(); setIsOpen(false); }} className={menuItemClass}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Export Markdown
          </button>

          <button onClick={() => { onSave(); setIsOpen(false); }} className={menuItemClass}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
            </svg>
            Save Changes
          </button>

          <div className="border-t border-border my-1" />

          <div className="px-3 py-2">
            <div className="text-[10px] font-bold text-foreground-faint uppercase tracking-wider mb-1.5">Dialect</div>
            <div className="flex items-center gap-1 bg-background-tertiary p-1 rounded-lg border border-border">
              <button
                onClick={() => { onVariantChange('Sotavento'); setIsOpen(false); }}
                className={variantButtonClass(variant === 'Sotavento')}
              >
                Sotavento
              </button>
              <button
                onClick={() => { onVariantChange('Barlavento'); setIsOpen(false); }}
                className={variantButtonClass(variant === 'Barlavento')}
              >
                Barlavento
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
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
  onRunChecks?: () => void;
  isChecking?: boolean;
  checkSummary?: CheckSummary | null;
  onToggleHistory?: () => void;
  onToggleGlossary?: () => void;
  isDirty?: boolean;
  onOpenSidebar?: () => void;
}

export function Header({
  bundle,
  onTitleChange,
  onSave,
  onExport,
  variant,
  onVariantChange,
  saveStatus,
  onRunChecks,
  isChecking,
  checkSummary,
  onToggleHistory,
  onToggleGlossary,
  isDirty,
  onOpenSidebar,
}: HeaderProps) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <header className="h-14 border-b border-border flex items-center px-3 gap-2 bg-background shrink-0 select-none">
        {onOpenSidebar && (
          <button
            onClick={onOpenSidebar}
            className="flex items-center justify-center min-w-[44px] min-h-[44px] text-foreground-muted hover:text-foreground transition-colors"
            aria-label="Open sidebar"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        )}

        <span className="flex-1 truncate text-sm font-medium text-foreground min-w-0">
          {bundle.meta.title || 'Untitled Document'}
        </span>

        {isDirty && (
          <div className="w-2 h-2 rounded-full bg-warning shrink-0" title="Unsaved changes" />
        )}

        <SaveIndicator status={saveStatus} />

        <OverflowMenu
          onRunChecks={onRunChecks}
          isChecking={isChecking}
          checkSummary={checkSummary}
          onToggleGlossary={onToggleGlossary}
          onToggleHistory={onToggleHistory}
          onExport={onExport}
          onSave={onSave}
          variant={variant}
          onVariantChange={onVariantChange}
        />
      </header>
    );
  }

  return (
    <header className="h-14 border-b border-border flex items-center justify-between px-6 bg-background shrink-0 select-none">
      <div className="flex items-center gap-4">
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
            className={variantButtonClass(variant === 'Sotavento')}
          >
            Sotavento
          </button>
          <button
            onClick={() => onVariantChange('Barlavento')}
            className={variantButtonClass(variant === 'Barlavento')}
          >
            Barlavento
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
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
            <div className="flex items-center gap-2 px-3 py-1 bg-success/10 text-success rounded-full text-[10px] font-bold border border-success/20">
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
          className="flex items-center gap-2 px-4 py-1.5 text-[11px] font-bold bg-primary text-primary-foreground hover:bg-primary-hover rounded-md transition-all shadow-sm"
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
