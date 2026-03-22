"use client";

interface DictionaryPaginationProps {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}

function getPageNumbers(
  current: number,
  total: number
): (number | "ellipsis")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i);
  }

  const pages: (number | "ellipsis")[] = [];
  pages.push(0);

  if (current > 2) {
    pages.push("ellipsis");
  }

  const start = Math.max(1, current - 1);
  const end = Math.min(total - 2, current + 1);

  for (let i = start; i <= end; i++) {
    if (!pages.includes(i)) pages.push(i);
  }

  if (current < total - 3) {
    pages.push("ellipsis");
  }

  if (!pages.includes(total - 1)) {
    pages.push(total - 1);
  }

  return pages;
}

export function DictionaryPagination({
  page,
  pageCount,
  onPageChange,
}: DictionaryPaginationProps) {
  if (pageCount <= 1) return null;

  const pages = getPageNumbers(page, pageCount);

  const btnBase =
    "min-w-[28px] h-7 px-1.5 text-xs font-medium rounded transition-colors";
  const btnInactive =
    "bg-background-secondary text-foreground-muted hover:text-foreground hover:bg-background-tertiary";
  const btnActive = "bg-primary text-primary-foreground";
  const btnDisabled = "opacity-30 cursor-not-allowed";

  return (
    <nav
      aria-label="Dictionary pagination"
      className="mt-4 flex items-center justify-center gap-1"
    >
      <button
        onClick={() => onPageChange(page - 1)}
        disabled={page === 0}
        aria-label="Previous page"
        className={`${btnBase} ${page === 0 ? btnDisabled : btnInactive}`}
      >
        &lsaquo;
      </button>

      {pages.map((p, i) =>
        p === "ellipsis" ? (
          <span
            key={`ellipsis-${i}`}
            aria-hidden="true"
            className="flex h-7 min-w-[28px] items-center justify-center text-xs text-foreground-faint"
          >
            &hellip;
          </span>
        ) : (
          <button
            key={p}
            onClick={() => onPageChange(p)}
            aria-label={`Page ${p + 1}${p === page ? ", current page" : ""}`}
            aria-current={p === page ? "page" : undefined}
            className={`${btnBase} ${p === page ? btnActive : btnInactive}`}
          >
            {p + 1}
          </button>
        )
      )}

      <button
        onClick={() => onPageChange(page + 1)}
        disabled={page >= pageCount - 1}
        aria-label="Next page"
        className={`${btnBase} ${page >= pageCount - 1 ? btnDisabled : btnInactive}`}
      >
        &rsaquo;
      </button>
    </nav>
  );
}
