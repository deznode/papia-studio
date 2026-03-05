'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { Mic, Settings } from 'lucide-react';
import type { BundleListItem } from '@/types';
import { ThemeToggle } from '@/components/ThemeToggle';
import { UserMenu } from '@/components/UserMenu';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Spinner } from '@/components/ui/Spinner';

interface HomeProps {
  bundles: BundleListItem[];
  onSelectBundle: (id: string) => void;
  onNewBundle: () => void;
  onImport: (file: File) => void;
  onDeleteBundle: (id: string) => void;
  isImporting?: boolean;
}

export function Home({ bundles, onSelectBundle, onNewBundle, onImport, onDeleteBundle, isImporting }: HomeProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredBundles = (() => {
    const query = searchQuery.toLowerCase();
    return bundles.filter(bundle =>
      bundle.title.toLowerCase().includes(query) ||
      (bundle.sourcePreview?.toLowerCase().includes(query) ?? false)
    );
  })();

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImport(file);
      e.target.value = ''; // Reset for re-import
    }
  };

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeleteTarget(id);
  };

  function renderDocumentList(): React.ReactNode {
    if (filteredBundles.length > 0) {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredBundles.map((bundle) => (
            <div
              key={bundle.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectBundle(bundle.id)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectBundle(bundle.id);
                }
              }}
              className="group flex flex-col text-left p-6 bg-card border border-border rounded-xl hover:bg-background-secondary hover:border-primary/30 transition-all shadow-sm hover:shadow-md relative overflow-hidden cursor-pointer"
            >
              <div className="flex justify-between items-start mb-3">
                <h3 className="text-base font-semibold text-foreground group-hover:text-primary transition-colors truncate pr-4">
                  {bundle.title || 'Untitled Document'}
                </h3>
                <button
                  onClick={(e) => handleDelete(e, bundle.id)}
                  className="p-1 rounded hover:bg-destructive/10 text-foreground-faint hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
                  title="Delete document"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>

              <p className="text-sm text-foreground-muted line-clamp-3 mb-6 leading-relaxed flex-1">
                {bundle.sourcePreview || 'No content yet...'}
              </p>

              <div className="flex items-center justify-between mt-auto">
                <div className="flex items-center gap-2 text-[11px] text-foreground-faint font-medium">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {new Date(bundle.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                </div>
                <div className="text-[10px] px-2 py-0.5 rounded bg-background border border-border text-foreground-faint font-bold uppercase tracking-tighter">
                  {bundle.sourcePreview?.length || 0} chars
                </div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (bundles.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center py-32 text-center border-2 border-dashed border-border rounded-2xl bg-background-secondary/30">
          <div className="w-16 h-16 bg-background rounded-full flex items-center justify-center mb-6 shadow-sm border border-border">
            <svg className="w-8 h-8 text-foreground-faint" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-2">No documents yet</h3>
          <p className="text-sm text-foreground-muted mb-8 max-w-xs mx-auto">
            Start your first Kriolu translation by creating a new document or importing a file.
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={onNewBundle}
              className="px-6 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary-hover shadow-sm transition-all"
            >
              Create document
            </button>
            <button
              onClick={handleImportClick}
              disabled={isImporting}
              className="px-6 py-2.5 font-semibold text-foreground-muted border border-border rounded-md hover:bg-background-secondary transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isImporting ? 'Importing...' : 'Import file'}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <svg className="w-10 h-10 text-foreground-faint mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <h3 className="text-base font-semibold text-foreground mb-1">No results for &ldquo;{searchQuery}&rdquo;</h3>
        <p className="text-sm text-foreground-muted mb-4">Try a different search term</p>
        <button
          onClick={() => setSearchQuery('')}
          className="text-sm font-medium text-primary hover:text-primary-hover transition-colors"
        >
          Clear search
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto bg-background selection:bg-primary/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 sm:mb-12">
          <div>
            <div className="inline-block relative mb-1">
              <h1 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight">Skrebe</h1>
              <div className="absolute -bottom-1 left-0 w-1/3 h-1 bg-primary rounded-full"></div>
            </div>
            <p className="text-foreground-muted text-sm font-medium mt-2">Kriolu Translation Editor</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".papia.json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            {/* Theme toggle */}
            <ThemeToggle />
            {/* Papia ASR button */}
            <Link
              href="/papia"
              className="flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-semibold text-foreground-muted border border-border rounded-md hover:bg-background-secondary transition-all"
            >
              <Mic className="w-4 h-4" />
              <span className="hidden sm:inline">Papia ASR</span>
              <span className="sm:hidden">ASR</span>
            </Link>
            <button
              onClick={handleImportClick}
              disabled={isImporting}
              className="flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-semibold text-foreground-muted border border-border rounded-md hover:bg-background-secondary transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isImporting ? (
                <Spinner className="h-4 w-4" />
              ) : (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
              )}
              {isImporting ? 'Importing...' : 'Import'}
            </button>
            <button
              onClick={onNewBundle}
              className="flex items-center gap-2 min-h-[44px] px-5 py-2 text-sm font-semibold bg-primary text-primary-foreground rounded-md hover:bg-primary-hover shadow-sm transition-all"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New
            </button>
            <Link
              href="/settings"
              className="flex items-center justify-center min-w-[44px] min-h-[44px] text-foreground-muted border border-border rounded-md hover:bg-background-secondary hover:text-foreground transition-all"
              title="Settings"
            >
              <Settings className="w-4 h-4" />
            </Link>
            <UserMenu isCollapsed={true} popoverDirection="down" />
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative mb-8 sm:mb-10 max-w-xl">
          <svg className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-foreground-faint" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search documents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-background border border-border rounded-lg py-3 pl-12 pr-4 text-sm text-foreground placeholder:text-foreground-faint focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all shadow-sm"
          />
        </div>

        {/* Document List */}
        <h2 className="text-xs font-bold text-foreground-faint uppercase tracking-[0.2em] mb-4">My Drafts</h2>

        {renderDocumentList()}
      </div>

      {deleteTarget && (
        <ConfirmDialog
          title="Delete document?"
          message="This action cannot be undone."
          confirmLabel="Delete"
          variant="destructive"
          onConfirm={() => {
            onDeleteBundle(deleteTarget);
            setDeleteTarget(null);
          }}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
