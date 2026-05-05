"use client";

import { useState, useRef, useEffect, type ReactNode } from "react";
import { Plus } from "lucide-react";
import type { BundleListItem } from "@/types";
import { AppHeader } from "@/components/AppHeader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Spinner } from "@/components/ui/Spinner";
import { TitleAccent } from "@/components/TitleAccent";

interface HomeProps {
  bundles: BundleListItem[];
  onSelectBundle: (id: string) => void;
  onNewBundle: () => void;
  onImport: (file: File) => void;
  onDeleteBundle: (id: string) => void;
  isImporting?: boolean;
  /** Extra controls injected into the AppHeader actions slot (e.g., "Open Folder"). */
  headerExtraActions?: ReactNode;
  /** Banner area rendered between AppHeader and the search bar (e.g., storage mode chrome). */
  storageBar?: ReactNode;
}

export function Home({
  bundles,
  onSelectBundle,
  onNewBundle,
  onImport,
  onDeleteBundle,
  isImporting,
  headerExtraActions,
  storageBar,
}: HomeProps): ReactNode {
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [heroInView, setHeroInView] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setHeroInView(entry.isIntersecting);
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const query = searchQuery.toLowerCase();
  const filteredBundles = bundles.filter(
    (bundle) =>
      bundle.title.toLowerCase().includes(query) ||
      (bundle.sourcePreview?.toLowerCase().includes(query) ?? false)
  );

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImport(file);
      e.target.value = ""; // Reset for re-import
    }
  };

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeleteTarget(id);
  };

  function renderDocumentList(): React.ReactNode {
    if (filteredBundles.length > 0) {
      return (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredBundles.map((bundle) => (
            <div
              key={bundle.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectBundle(bundle.id)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectBundle(bundle.id);
                }
              }}
              className="group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border border-border bg-card p-6 text-left shadow-sm transition-all hover:border-primary/30 hover:bg-background-secondary hover:shadow-md"
            >
              <div className="mb-3 flex items-start justify-between">
                <h3 className="truncate pr-4 text-base font-semibold text-foreground transition-colors group-hover:text-primary">
                  {bundle.title || "Untitled Document"}
                </h3>
                <button
                  onClick={(e) => handleDelete(e, bundle.id)}
                  className="rounded p-1 text-foreground-faint opacity-0 transition-colors group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
                  title="Delete document"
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
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                </button>
              </div>

              <p className="mb-6 line-clamp-3 flex-1 text-sm leading-relaxed text-foreground-muted">
                {bundle.sourcePreview || "No content yet..."}
              </p>

              <div className="mt-auto flex items-center justify-between">
                <div className="flex items-center gap-2 text-[11px] font-medium text-foreground-faint">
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
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  {new Date(bundle.updatedAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </div>
                <div className="rounded border border-border bg-background px-2 py-0.5 text-[10px] font-bold tracking-tighter text-foreground-faint uppercase">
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
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-background-secondary/30 py-32 text-center">
          <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-border bg-background shadow-sm">
            <svg
              className="h-8 w-8 text-foreground-faint"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </div>
          <h3 className="mb-2 text-lg font-semibold text-foreground">
            No documents yet
          </h3>
          <p className="mx-auto mb-8 max-w-xs text-sm text-foreground-muted">
            Start your first Kriolu translation by creating a new document or
            importing a file.
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={onNewBundle}
              className="rounded-md bg-primary px-6 py-2.5 font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover"
            >
              Create document
            </button>
            <button
              onClick={handleImportClick}
              disabled={isImporting}
              className="rounded-md border border-border px-6 py-2.5 font-semibold text-foreground-muted transition-all hover:bg-background-secondary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isImporting ? "Importing..." : "Import file"}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <svg
          className="mb-4 h-10 w-10 text-foreground-faint"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <h3 className="mb-1 text-base font-semibold text-foreground">
          No results for &ldquo;{searchQuery}&rdquo;
        </h3>
        <p className="mb-4 text-sm text-foreground-muted">
          Try a different search term
        </p>
        <button
          onClick={() => setSearchQuery("")}
          className="text-sm font-medium text-primary transition-colors hover:text-primary-hover"
        >
          Clear search
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto bg-background selection:bg-primary/10">
      <input
        ref={fileInputRef}
        type="file"
        accept=".papia.json,application/json"
        onChange={handleFileChange}
        className="hidden"
      />

      <AppHeader
        title="Skrebe"
        titleVisible={!heroInView}
        onImport={handleImportClick}
        heroContent={
          <div>
            <div className="relative mb-1 inline-block">
              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Skrebe
              </h1>
              <TitleAccent />
            </div>
            <p className="mt-2 text-sm font-medium text-foreground-muted">
              Kriolu Translation Editor
            </p>
          </div>
        }
        actions={
          <>
            {headerExtraActions}
            {/* Import — desktop only */}
            <button
              onClick={handleImportClick}
              disabled={isImporting}
              className="hidden min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-semibold text-foreground-muted transition-all hover:bg-background-secondary disabled:cursor-not-allowed disabled:opacity-50 sm:flex sm:px-4"
            >
              {isImporting ? (
                <Spinner className="h-4 w-4" />
              ) : (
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
                    d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                  />
                </svg>
              )}
              <span className="hidden sm:inline">
                {isImporting ? "Importing..." : "Import"}
              </span>
            </button>
            {/* New — desktop only */}
            <button
              onClick={onNewBundle}
              className="hidden min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover sm:flex"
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
              New
            </button>
          </>
        }
      />

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {storageBar}
        {/* Hero Title */}
        <div ref={titleRef} className="mb-10 hidden sm:mb-12 md:block">
          <div className="relative mb-1 inline-block">
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Skrebe
            </h1>
            <TitleAccent />
          </div>
          <p className="mt-2 text-sm font-medium text-foreground-muted">
            Kriolu Translation Editor
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative mb-8 max-w-xl sm:mb-10">
          <svg
            className="absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-foreground-faint"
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
            placeholder="Search documents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-border bg-background py-3 pr-4 pl-12 text-sm text-foreground shadow-sm transition-all placeholder:text-foreground-faint focus:border-primary/40 focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </div>

        {/* Document List */}
        <h2 className="mb-4 text-xs font-bold tracking-[0.2em] text-foreground-faint uppercase">
          My Drafts
        </h2>

        {renderDocumentList()}
      </div>

      {/* Mobile FAB */}
      <button
        onClick={onNewBundle}
        className="fixed right-6 bottom-6 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-all hover:bg-primary-hover active:scale-95 sm:hidden"
        style={{
          bottom: "max(1.5rem, calc(env(safe-area-inset-bottom, 0px) + 1rem))",
        }}
        aria-label="New document"
      >
        <Plus className="h-6 w-6" />
      </button>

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
