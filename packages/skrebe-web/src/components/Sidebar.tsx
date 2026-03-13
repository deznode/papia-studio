'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import type { BundleListItem } from '@/types';
import { ThemeToggle } from '@/components/ThemeToggle';
import { UserMenu } from '@/components/UserMenu';
import { SkrebeIcon } from '@/components/icons/SkrebeIcon';
import { getSidebarNavItems, type SidebarNavItem } from '@/lib/sidebar-nav-items';

interface SidebarProps {
  bundles: BundleListItem[];
  activeBundleId: string | null;
  onSelectBundle: (id: string) => void;
  onNewBundle: () => void;
  onGoHome: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

/* ─── Internal Sub-components ─────────────────────────────────── */

function SidebarHeader({
  isCollapsed,
  onGoHome,
  onNewBundle,
}: {
  isCollapsed: boolean;
  onGoHome: () => void;
  onNewBundle: () => void;
}) {
  return (
    <div className={`h-14 flex items-center border-b border-border bg-background ${
      isCollapsed ? 'px-2 justify-center' : 'px-4 justify-between'
    }`}>
      <button
        onClick={onGoHome}
        className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
        title={isCollapsed ? 'Dashboard (Skrebe)' : undefined}
      >
        <SkrebeIcon className="w-6 h-6 shrink-0 shadow-sm" />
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
  );
}

function CollapsedNav({
  items,
  activeBundleId,
  hasActiveDocument,
}: {
  items: SidebarNavItem[];
  activeBundleId: string | null;
  hasActiveDocument: boolean;
}) {
  return (
    <div className="flex-1 flex flex-col items-center py-3 gap-1">
      {items.map((item) => {
        const isActive = item.isActive?.(activeBundleId) ?? false;

        const content = (
          <>
            {item.icon}
            {/* Tooltip — appears to the right */}
            <span className="pointer-events-none absolute left-full ml-2 whitespace-nowrap rounded-md bg-popover text-popover-foreground border border-border px-2 py-1 text-xs font-medium shadow-md opacity-0 group-hover/nav:opacity-100 transition-opacity z-50">
              {item.label}
              {item.shortcut && (
                <span className="ml-1.5 text-foreground-muted text-[10px]">{item.shortcut}</span>
              )}
            </span>
          </>
        );

        const className = `group/nav relative p-2 rounded-md transition-colors ${
          isActive
            ? 'bg-primary/10 text-primary'
            : 'text-foreground-muted hover:bg-background-tertiary hover:text-foreground'
        }`;

        if (item.type === 'link' && item.href) {
          return (
            <Link key={item.id} href={item.href} className={className}>
              {content}
            </Link>
          );
        }

        return (
          <button
            key={item.id}
            onClick={item.onClick}
            className={className}
            aria-label={item.label}
          >
            {content}
          </button>
        );
      })}

      {/* Active document indicator */}
      {hasActiveDocument && (
        <div className="flex items-center justify-center p-2">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" title="Active document"></div>
        </div>
      )}
    </div>
  );
}

function SidebarNav({
  bundles,
  activeBundleId,
  onSelectBundle,
  onGoHome,
  searchQuery,
  onSearchChange,
}: {
  bundles: BundleListItem[];
  activeBundleId: string | null;
  onSelectBundle: (id: string) => void;
  onGoHome: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}) {
  return (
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
            onChange={(e) => onSearchChange(e.target.value)}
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
              <svg className="w-4 h-4 text-foreground-faint group-hover:text-primary transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-14 0m14 0a7 7 0 00-14 0m14 0v1a7 7 0 01-14 0v-1m14 0H5m7 7v3m-3 0h6" />
              </svg>
              Papia ASR
            </Link>
            {/* Dictionary Browser link */}
            <Link
              href="/dictionary"
              className="w-full flex items-center gap-2.5 px-2 py-1.5 text-xs font-medium text-foreground-muted hover:bg-background-tertiary hover:text-foreground rounded-md transition-all group"
            >
              <svg className="w-4 h-4 text-foreground-faint group-hover:text-primary transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
              Dictionary
            </Link>
          </nav>
        </div>

        <div className="px-3">
          <div className="flex items-center justify-between px-2 mb-2">
            <h3 className="text-[10px] font-bold text-foreground-faint uppercase tracking-[0.15em]">Drafts</h3>
            <span className="text-[9px] font-bold text-foreground-faint bg-background-tertiary px-1 rounded">{bundles.length}</span>
          </div>
          <nav className="space-y-0.5">
            {bundles.map((bundle) => (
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
  );
}

function SidebarFooter({
  isCollapsed,
  onToggleCollapse,
}: {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}) {
  return (
    <div className={`h-10 border-t border-border bg-background mt-auto flex items-center ${isCollapsed ? 'px-2 justify-center' : 'px-3 justify-between'}`}>
      {isCollapsed ? (
        <button
          onClick={onToggleCollapse}
          className="p-1.5 hover:bg-background-tertiary rounded-md text-foreground-faint hover:text-foreground transition-all border border-transparent hover:border-border"
          title="Expand Sidebar (Cmd+\)"
          aria-label="Expand Sidebar"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
          </svg>
        </button>
      ) : (
        <>
          <UserMenu isCollapsed={false} />
          <div className="flex items-center gap-1">
            <ThemeToggle className="p-1.5" />
            <Link
              href="/settings"
              className="p-1.5 hover:bg-background-tertiary rounded-md text-foreground-faint hover:text-foreground transition-all border border-transparent hover:border-border"
              title="Settings"
              aria-label="Settings"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.573-1.066z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </Link>
            <button
              onClick={onToggleCollapse}
              className="p-1.5 hover:bg-background-tertiary rounded-md text-foreground-faint hover:text-foreground transition-all border border-transparent hover:border-border"
              title="Collapse Sidebar (Cmd+\)"
              aria-label="Collapse Sidebar"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              </svg>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ─── Main Sidebar ────────────────────────────────────────────── */

export function Sidebar({
  bundles,
  activeBundleId,
  onSelectBundle,
  onNewBundle,
  onGoHome,
  isCollapsed,
  onToggleCollapse,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredBundles = useMemo(() => {
    if (!searchQuery.trim()) return bundles;
    const query = searchQuery.toLowerCase();
    return bundles.filter((b) =>
      (b.title || 'Untitled').toLowerCase().includes(query)
    );
  }, [bundles, searchQuery]);

  const hasActiveDocument = activeBundleId !== null;

  const navItems = useMemo(
    () => getSidebarNavItems({ onNewBundle, onGoHome }),
    [onNewBundle, onGoHome]
  );

  return (
    <aside
      className={`h-full bg-background-secondary border-r border-border flex flex-col select-none transition-all duration-200 ${
        isCollapsed ? 'w-12' : 'w-64'
      }`}
    >
      <SidebarHeader
        isCollapsed={isCollapsed}
        onGoHome={onGoHome}
        onNewBundle={onNewBundle}
      />

      {isCollapsed ? (
        <CollapsedNav
          items={navItems}
          activeBundleId={activeBundleId}
          hasActiveDocument={hasActiveDocument}
        />
      ) : (
        <SidebarNav
          bundles={filteredBundles}
          activeBundleId={activeBundleId}
          onSelectBundle={onSelectBundle}
          onGoHome={onGoHome}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />
      )}

      <SidebarFooter
        isCollapsed={isCollapsed}
        onToggleCollapse={onToggleCollapse}
      />
    </aside>
  );
}
