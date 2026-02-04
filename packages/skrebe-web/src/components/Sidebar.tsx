'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Mic, Settings } from 'lucide-react';
import type { BundleListItem } from '@/types';
import { ThemeToggle } from '@/components/ThemeToggle';

interface SidebarProps {
  bundles: BundleListItem[];
  activeBundleId: string | null;
  onSelectBundle: (id: string) => void;
  onNewBundle: () => void;
  onGoHome: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({
  bundles,
  activeBundleId,
  onSelectBundle,
  onNewBundle,
  onGoHome,
  isCollapsed,
  onToggleCollapse
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredBundles = useMemo(() => {
    if (!searchQuery.trim()) return bundles;
    const query = searchQuery.toLowerCase();
    return bundles.filter((b) =>
      (b.title || 'Untitled').toLowerCase().includes(query)
    );
  }, [bundles, searchQuery]);

  // Check if there's an active document (for showing indicator in collapsed state)
  const hasActiveDocument = activeBundleId !== null;

  return (
    <aside
      className={`h-full bg-background-secondary border-r border-border flex flex-col select-none transition-all duration-200 ${
        isCollapsed ? 'w-12' : 'w-64'
      }`}
    >
      {/* App Branding */}
      <div className={`h-14 flex items-center border-b border-border bg-background ${
        isCollapsed ? 'px-2 justify-center' : 'px-4 justify-between'
      }`}>
        <button
          onClick={onGoHome}
          className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
          title={isCollapsed ? 'Dashboard (Skrebe)' : undefined}
        >
          <div className="w-6 h-6 bg-primary rounded-md flex items-center justify-center text-primary-foreground text-[10px] font-bold shadow-lig-sm shrink-0">
            SK
          </div>
          {!isCollapsed && (
            <h1 className="font-bold text-foreground text-sm tracking-tight">Skrebe</h1>
          )}
        </button>
        {!isCollapsed && (
          <button
            onClick={onNewBundle}
            className="p-1.5 hover:bg-background-tertiary rounded-md text-foreground-muted transition-colors border border-transparent hover:border-border"
            title="New Document (Ctrl+N)"
            aria-label="New Document"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
        )}
      </div>

      {/* Collapsed: Icon buttons */}
      {isCollapsed ? (
        <div className="flex-1 flex flex-col items-center py-3 gap-2">
          {/* New Document button */}
          <button
            onClick={onNewBundle}
            className="p-2 hover:bg-background-tertiary rounded-md text-foreground-muted hover:text-foreground transition-colors"
            title="New Document (Ctrl+N)"
            aria-label="New Document"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>

          {/* Dashboard button */}
          <button
            onClick={onGoHome}
            className={`p-2 rounded-md transition-colors ${
              activeBundleId === null
                ? 'bg-primary/10 text-primary'
                : 'text-foreground-muted hover:bg-background-tertiary hover:text-foreground'
            }`}
            title="Dashboard"
            aria-label="Dashboard"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
          </button>

          {/* Papia ASR button (collapsed) */}
          <Link
            href="/papia"
            className="p-2 hover:bg-background-tertiary rounded-md text-foreground-muted hover:text-foreground transition-colors"
            title="Papia ASR"
          >
            <Mic className="w-4 h-4" />
          </Link>

          {/* Active document indicator */}
          {hasActiveDocument && (
            <div className="flex items-center justify-center p-2">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" title="Active document"></div>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Search Bar */}
          <div className="p-3">
            <div className="relative group">
              <svg className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-foreground-faint group-focus-within:text-primary transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Find translation..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-background-tertiary border border-border rounded-md py-1.5 pl-9 pr-3 text-xs text-foreground placeholder-foreground-faint focus:ring-1 focus:ring-primary/20 focus:border-primary/40 outline-none transition-all"
              />
            </div>
          </div>

          {/* Nav Groups */}
          <div className="flex-1 overflow-y-auto no-scrollbar py-2">
            <div className="px-3 mb-6">
              <h3 className="px-2 mb-2 text-[10px] font-bold text-foreground-faint uppercase tracking-[0.15em]">Editor</h3>
              <nav className="space-y-0.5">
                <button
                  onClick={onGoHome}
                  className={`w-full flex items-center gap-2.5 px-2 py-1.5 text-xs font-medium rounded-md transition-all group ${
                    activeBundleId === null ? 'bg-primary/10 text-primary' : 'text-foreground-muted hover:bg-background-tertiary hover:text-foreground'
                  }`}
                >
                  <svg className={`w-4 h-4 group-hover:text-primary transition-colors ${activeBundleId === null ? 'text-primary' : 'text-foreground-faint'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                  </svg>
                  Dashboard
                </button>
                <button className="w-full flex items-center gap-2.5 px-2 py-1.5 text-xs font-medium text-foreground-muted hover:bg-background-tertiary hover:text-foreground rounded-md transition-all group">
                  <svg className="w-4 h-4 text-foreground-faint group-hover:text-primary transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Recent Tasks
                </button>
                {/* Papia ASR link */}
                <Link
                  href="/papia"
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 text-xs font-medium text-foreground-muted hover:bg-background-tertiary hover:text-foreground rounded-md transition-all group"
                >
                  <Mic className="w-4 h-4 text-foreground-faint group-hover:text-primary transition-colors" />
                  Papia ASR
                </Link>
              </nav>
            </div>

            <div className="px-3">
              <div className="flex items-center justify-between px-2 mb-2">
                <h3 className="text-[10px] font-bold text-foreground-faint uppercase tracking-[0.15em]">Drafts</h3>
                <span className="text-[9px] font-bold text-foreground-faint bg-background-tertiary px-1 rounded">{filteredBundles.length}</span>
              </div>
              <nav className="space-y-0.5">
                {filteredBundles.map((bundle) => (
                  <button
                    key={bundle.id}
                    onClick={() => onSelectBundle(bundle.id)}
                    className={`w-full group flex items-center justify-between px-2 py-1.5 text-xs font-medium rounded-md transition-all ${
                      activeBundleId === bundle.id
                        ? 'bg-primary/10 text-primary'
                        : 'text-foreground-muted hover:bg-background-tertiary hover:text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <svg className={`w-4 h-4 flex-shrink-0 ${activeBundleId === bundle.id ? 'text-primary' : 'text-foreground-faint'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <span className="truncate">{bundle.title || 'Untitled'}</span>
                    </div>
                    {activeBundleId === bundle.id && (
                      <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></div>
                    )}
                  </button>
                ))}
              </nav>
            </div>
          </div>
        </>
      )}

      {/* Sidebar Footer */}
      <div className={`border-t border-border bg-background mt-auto ${isCollapsed ? 'p-2' : 'p-3 space-y-3'}`}>
        <div className={`flex items-center ${isCollapsed ? 'flex-col gap-2' : 'justify-between'}`}>
          {!isCollapsed && (
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-7 h-7 rounded-lg bg-background-tertiary border border-border flex items-center justify-center text-[10px] font-bold text-foreground-muted shrink-0">
                TU
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="text-[11px] font-bold text-foreground truncate">Kriolu Project</p>
                <p className="text-[9px] text-foreground-faint uppercase tracking-tighter">Pro Translator</p>
              </div>
            </div>
          )}

          {/* Collapsed: User avatar */}
          {isCollapsed && (
            <div
              className="w-7 h-7 rounded-lg bg-background-tertiary border border-border flex items-center justify-center text-[10px] font-bold text-foreground-muted"
              title="Kriolu Project - Pro Translator"
            >
              TU
            </div>
          )}

          {/* Theme toggle */}
          <ThemeToggle className="p-1.5" />

          {/* Settings link */}
          <Link
            href="/settings"
            className="p-1.5 hover:bg-background-tertiary rounded-md text-foreground-faint hover:text-foreground transition-all border border-transparent hover:border-border"
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="w-3.5 h-3.5" />
          </Link>

          {/* Collapse/Expand toggle */}
          <button
            onClick={onToggleCollapse}
            className="p-1.5 hover:bg-background-tertiary rounded-md text-foreground-faint hover:text-foreground transition-all border border-transparent hover:border-border"
            title={isCollapsed ? 'Expand Sidebar (Cmd+\\)' : 'Collapse Sidebar (Cmd+\\)'}
            aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? (
              // Chevron right (expand)
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
              </svg>
            ) : (
              // Chevron left (collapse)
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
