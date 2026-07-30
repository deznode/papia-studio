"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { QUADRANT_LABELS, type Quadrant } from "@/lib/docs/types";

export interface SearchEntry {
  title: string;
  description: string;
  quadrant: Quadrant;
  href: string;
}

/**
 * The hub's search field and result list.
 *
 * Both `header` (the title block) and `children` (the quadrant grid) are
 * server-rendered slots. Passing them through means the grid — every card,
 * every description — never ships as client JS; this component only holds the
 * query string and the flat index it filters. That index comes from the same
 * `listDocs()` call that rendered the grid, so the two cannot disagree.
 *
 * The shell owns the title-row layout because the field sits *in* that row
 * while the results replace what sits *below* it — one component has to
 * straddle both.
 */
export function DocsSearchShell({
  entries,
  header,
  children,
}: {
  entries: SearchEntry[];
  header: ReactNode;
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return entries.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q)
    );
  }, [entries, query]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable === true;

      if (event.key === "/" && !typing) {
        // Without this the slash lands in the field we are about to focus.
        event.preventDefault();
        inputRef.current?.focus();
        return;
      }
      if (event.key === "Escape" && target === inputRef.current) {
        setQuery("");
        inputRef.current?.blur();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <div className="mb-[clamp(32px,5vw,52px)] flex flex-wrap items-end justify-between gap-7">
        {header}
        <label className="flex min-w-[260px] flex-[0_1_300px] items-center gap-[9px] rounded-md border border-border bg-background-secondary px-3 py-[9px] focus-within:border-ring focus-within:ring-2 focus-within:ring-ring">
          <Search
            className="size-4 shrink-0 text-foreground-faint"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the docs"
            aria-label="Search the docs"
            className="min-w-0 flex-1 border-0 bg-transparent text-[14px] text-foreground outline-none placeholder:text-foreground-faint"
          />
          <kbd
            aria-hidden="true"
            className="rounded-[4px] bg-background-tertiary px-1.5 py-0.5 font-mono text-[11px] text-foreground-faint"
          >
            /
          </kbd>
        </label>
      </div>

      {/* The live region is always mounted, and only its text changes. A
          region inserted at the same moment its content appears is unreliably
          announced — several screen readers only watch regions that already
          existed when the mutation happened. */}
      <p
        aria-live="polite"
        className={
          results === null ? "sr-only" : "text-[13px] text-foreground-muted"
        }
      >
        {results === null
          ? ""
          : `${results.length} ${results.length === 1 ? "result" : "results"}`}
      </p>

      {results === null ? (
        children
      ) : (
        <div>
          {results.length === 0 ? (
            // Never a blank region — a silent empty state reads as a broken
            // filter rather than an empty one.
            <p className="mt-4 text-[14px] text-foreground-muted">
              No articles match “{query}”.
            </p>
          ) : (
            <div className="mt-4 flex flex-col gap-2.5" data-results>
              {results.map((entry) => (
                <Link
                  key={entry.href}
                  href={entry.href}
                  className="block rounded-lg border border-border bg-card px-[18px] py-4 transition-[border-color,background] duration-150 ease-out hover:border-primary/35 hover:bg-background-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h3 className="text-[14.5px] font-semibold text-foreground">
                      {entry.title}
                    </h3>
                    <span className="font-mono text-[11px] text-foreground-faint">
                      {QUADRANT_LABELS[entry.quadrant]}
                    </span>
                  </div>
                  <p className="mt-[5px] text-[13.5px] leading-[1.5] text-foreground-muted">
                    {entry.description}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
