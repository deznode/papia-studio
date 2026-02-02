'use client';

import { useState, useMemo } from 'react';
import type { BundleListItem } from '@/types';

interface SidebarProps {
  bundles: BundleListItem[];
  activeBundleId: string | null;
  onSelectBundle: (id: string) => void;
  onNewBundle: () => void;
  onToggleTheme: () => void;
  onGoHome: () => void;
  isDark: boolean;
}

export function Sidebar({
  bundles,
  activeBundleId,
  onSelectBundle,
  onNewBundle,
  onToggleTheme,
  onGoHome,
  isDark
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredBundles = useMemo(() => {
    if (!searchQuery.trim()) return bundles;
    const query = searchQuery.toLowerCase();
    return bundles.filter((b) =>
      (b.title || 'Untitled').toLowerCase().includes(query)
    );
  }, [bundles, searchQuery]);

  return (
    <aside className="w-64 h-full bg-background-secondary border-r border-border flex flex-col select-none">
      {/* App Branding */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-border bg-background">
        <button
          onClick={onGoHome}
          className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
        >
          <div className="w-6 h-6 bg-primary rounded-md flex items-center justify-center text-primary-foreground text-[10px] font-bold shadow-lig-sm">
            SK
          </div>
          <h1 className="font-bold text-foreground text-sm tracking-tight">Skrebe</h1>
        </button>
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
      </div>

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

      {/* Sidebar Footer */}
      <div className="p-3 border-t border-border bg-background mt-auto space-y-3">
        <div className="flex items-center justify-between">
           <div className="flex items-center gap-2.5 overflow-hidden">
             <div className="w-7 h-7 rounded-lg bg-background-tertiary border border-border flex items-center justify-center text-[10px] font-bold text-foreground-muted shrink-0">
               TU
             </div>
             <div className="flex-1 overflow-hidden">
               <p className="text-[11px] font-bold text-foreground truncate">Kriolu Project</p>
               <p className="text-[9px] text-foreground-faint uppercase tracking-tighter">Pro Translator</p>
             </div>
           </div>
           <button
             onClick={onToggleTheme}
             className="p-1.5 hover:bg-background-tertiary rounded-md text-foreground-faint hover:text-foreground transition-all border border-transparent hover:border-border"
             title="Toggle Theme"
             aria-label="Toggle Theme"
           >
             {isDark ? (
               <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
               </svg>
             ) : (
               <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
               </svg>
             )}
           </button>
        </div>
      </div>
    </aside>
  );
}
