"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import type { BundleListItem } from "@/types";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserMenu } from "@/components/UserMenu";
import { SkrebeIcon } from "@/components/icons/SkrebeIcon";
import {
  getSidebarNavItems,
  type SidebarNavItem,
} from "@/lib/sidebar-nav-items";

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
    <div
      className={`flex h-14 items-center border-b border-border bg-background ${
        isCollapsed ? "justify-center px-2" : "justify-between px-4"
      }`}
    >
      <button
        onClick={onGoHome}
        className="flex items-center gap-2.5 transition-opacity hover:opacity-80"
        title={isCollapsed ? "Dashboard (Skrebe)" : undefined}
      >
        <SkrebeIcon className="h-6 w-6 shrink-0 shadow-sm" />
        {!isCollapsed && (
          <h1 className="text-sm font-bold tracking-tight text-foreground">
            Skrebe
          </h1>
        )}
      </button>
      {!isCollapsed && (
        <button
          onClick={onNewBundle}
          className="rounded-md border border-transparent p-1.5 text-foreground-muted transition-colors hover:border-border hover:bg-background-tertiary"
          title="New Document (Ctrl+N)"
          aria-label="New Document"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4v16m8-8H4"
            />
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
    <div className="flex flex-1 flex-col items-center gap-1 py-3">
      {items.map((item) => {
        const isActive = item.isActive?.(activeBundleId) ?? false;

        const content = (
          <>
            {item.icon}
            {/* Tooltip — appears to the right */}
            <span className="pointer-events-none absolute left-full z-50 ml-2 rounded-md border border-border bg-popover px-2 py-1 text-xs font-medium whitespace-nowrap text-popover-foreground opacity-0 shadow-md transition-opacity group-hover/nav:opacity-100">
              {item.label}
              {item.shortcut && (
                <span className="ml-1.5 text-[10px] text-foreground-muted">
                  {item.shortcut}
                </span>
              )}
            </span>
          </>
        );

        const className = `group/nav relative p-2 rounded-md transition-colors ${
          isActive
            ? "bg-primary/10 text-primary"
            : "text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
        }`;

        if (item.type === "link" && item.href) {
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
          <div
            className="h-2 w-2 animate-pulse rounded-full bg-primary"
            title="Active document"
          ></div>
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
        <div className="group relative">
          <svg
            className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-foreground-faint transition-colors group-focus-within:text-primary"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            type="text"
            placeholder="Find translation..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full rounded-md border border-border bg-background-tertiary py-1.5 pr-3 pl-9 text-xs text-foreground placeholder-foreground-faint transition-all outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/20"
          />
        </div>
      </div>

      {/* Nav Groups */}
      <div className="no-scrollbar flex-1 overflow-y-auto py-2">
        <div className="mb-6 px-3">
          <h3 className="mb-2 px-2 text-[10px] font-bold tracking-[0.15em] text-foreground-faint uppercase">
            Editor
          </h3>
          <nav className="space-y-0.5">
            <button
              onClick={onGoHome}
              className={`group flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-medium transition-all ${
                activeBundleId === null
                  ? "bg-primary/10 text-primary"
                  : "text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
              }`}
            >
              <svg
                className={`h-4 w-4 transition-colors group-hover:text-primary ${activeBundleId === null ? "text-primary" : "text-foreground-faint"}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                />
              </svg>
              Dashboard
            </button>
            <button className="group flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-medium text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground">
              <svg
                className="h-4 w-4 text-foreground-faint transition-colors group-hover:text-primary"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              Recent Tasks
            </button>
            {/* Papia ASR link */}
            <Link
              href="/papia"
              className="group flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-medium text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
            >
              <svg
                className="h-4 w-4 text-foreground-faint transition-colors group-hover:text-primary"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 11a7 7 0 01-14 0m14 0a7 7 0 00-14 0m14 0v1a7 7 0 01-14 0v-1m14 0H5m7 7v3m-3 0h6"
                />
              </svg>
              Papia ASR
            </Link>
            {/* Dictionary Browser link */}
            <Link
              href="/dictionary"
              className="group flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-medium text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
            >
              <svg
                className="h-4 w-4 text-foreground-faint transition-colors group-hover:text-primary"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                />
              </svg>
              Dictionary
            </Link>
          </nav>
        </div>

        <div className="px-3">
          <div className="mb-2 flex items-center justify-between px-2">
            <h3 className="text-[10px] font-bold tracking-[0.15em] text-foreground-faint uppercase">
              Drafts
            </h3>
            <span className="rounded bg-background-tertiary px-1 text-[9px] font-bold text-foreground-faint">
              {bundles.length}
            </span>
          </div>
          <nav className="space-y-0.5">
            {bundles.map((bundle) => (
              <button
                key={bundle.id}
                onClick={() => onSelectBundle(bundle.id)}
                className={`group flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                  activeBundleId === bundle.id
                    ? "bg-primary/10 text-primary"
                    : "text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
                }`}
              >
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <svg
                    className={`h-4 w-4 flex-shrink-0 ${activeBundleId === bundle.id ? "text-primary" : "text-foreground-faint"}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                  <span className="truncate">{bundle.title || "Untitled"}</span>
                </div>
                {activeBundleId === bundle.id && (
                  <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary"></div>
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
    <div
      className={`mt-auto flex h-10 items-center border-t border-border bg-background ${isCollapsed ? "justify-center px-2" : "justify-between px-3"}`}
    >
      {isCollapsed ? (
        <button
          onClick={onToggleCollapse}
          className="rounded-md border border-transparent p-1.5 text-foreground-faint transition-all hover:border-border hover:bg-background-tertiary hover:text-foreground"
          title="Expand Sidebar (Cmd+\)"
          aria-label="Expand Sidebar"
        >
          <svg
            className="h-3.5 w-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 5l7 7-7 7M5 5l7 7-7 7"
            />
          </svg>
        </button>
      ) : (
        <>
          <UserMenu isCollapsed={false} />
          <div className="flex items-center gap-1">
            <ThemeToggle className="p-1.5" />
            <Link
              href="/settings"
              className="rounded-md border border-transparent p-1.5 text-foreground-faint transition-all hover:border-border hover:bg-background-tertiary hover:text-foreground"
              title="Settings"
              aria-label="Settings"
            >
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.573-1.066z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
            </Link>
            <button
              onClick={onToggleCollapse}
              className="rounded-md border border-transparent p-1.5 text-foreground-faint transition-all hover:border-border hover:bg-background-tertiary hover:text-foreground"
              title="Collapse Sidebar (Cmd+\)"
              aria-label="Collapse Sidebar"
            >
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M11 19l-7-7 7-7m8 14l-7-7 7-7"
                />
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
  const [searchQuery, setSearchQuery] = useState("");

  const filteredBundles = useMemo(() => {
    if (!searchQuery.trim()) return bundles;
    const query = searchQuery.toLowerCase();
    return bundles.filter((b) =>
      (b.title || "Untitled").toLowerCase().includes(query)
    );
  }, [bundles, searchQuery]);

  const hasActiveDocument = activeBundleId !== null;

  const navItems = useMemo(
    () => getSidebarNavItems({ onNewBundle, onGoHome }),
    [onNewBundle, onGoHome]
  );

  return (
    <aside
      className={`flex h-full flex-col border-r border-border bg-background-secondary transition-all duration-200 select-none ${
        isCollapsed ? "w-12" : "w-64"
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
