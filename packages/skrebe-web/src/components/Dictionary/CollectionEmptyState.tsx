"use client";

interface CollectionEmptyStateProps {
  /** Display name of the active collection (shown beside the dot). */
  collectionName: string;
  /** Tailwind `bg-*` token for the collection's dot (matches sidebar dot). */
  dotClass: string;
  onAddWord: () => void;
  onImport?: () => void;
}

/**
 * Right-pane empty state for a freshly-created user collection (FR-012,
 * artboard `c-empty`). Reuses the workbench's content-first voice — no
 * promotional verbs, two CTAs surfacing the same modals the toolbar
 * exposes. Renders inside the detail pane slot.
 */
export function CollectionEmptyState({
  collectionName,
  dotClass,
  onAddWord,
  onImport,
}: CollectionEmptyStateProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 py-10 text-center">
      <div className="mb-5 inline-flex h-16 w-16 items-center justify-center rounded-[14px] border border-border bg-background-secondary text-foreground-faint">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M4 20a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2z" />
        </svg>
      </div>
      <div className="mb-2 flex items-center gap-1.5">
        <span
          className={`inline-block h-[7px] w-[7px] rounded-full ${dotClass}`}
          aria-hidden
        />
        <h2 className="text-[18px] font-bold tracking-[-0.01em] text-foreground">
          {collectionName}
        </h2>
      </div>
      <p className="max-w-[320px] text-[14px] leading-[1.5] text-foreground-muted">
        This collection is empty. Add words one at a time, or import a CSV or
        JSON file to fill it.
      </p>
      <div className="mt-[22px] flex items-center gap-2">
        <button
          type="button"
          onClick={onAddWord}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-[13.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          Add a word
        </button>
        {onImport ? (
          <button
            type="button"
            onClick={onImport}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-transparent px-3 py-2 text-[13.5px] font-medium text-foreground-muted hover:text-foreground"
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
            </svg>
            Import file
          </button>
        ) : null}
      </div>
      <p className="mt-[18px] max-w-[280px] text-[11.5px] leading-[1.5] text-foreground-faint">
        Imported words land in{" "}
        <strong className="font-semibold text-foreground-muted">
          Needs review
        </strong>{" "}
        so you can triage them.
      </p>
    </div>
  );
}
