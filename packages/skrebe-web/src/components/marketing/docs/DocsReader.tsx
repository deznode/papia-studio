import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { QuadrantChip } from "@/components/marketing/docs/QuadrantChip";
import { UpdatedStamp } from "@/components/marketing/docs/UpdatedStamp";
import {
  QUADRANT_LABELS,
  type DocFrontmatter,
  type DocListEntry,
  type Quadrant,
} from "@/lib/docs/types";

interface DocsReaderProps {
  quadrant: Quadrant;
  slug: string;
  frontmatter: DocFrontmatter;
  prev: DocListEntry | null;
  next: DocListEntry | null;
  children: ReactNode;
}

export function DocsReader({
  quadrant,
  frontmatter,
  prev,
  next,
  children,
}: DocsReaderProps) {
  return (
    <article className="mx-auto w-full max-w-3xl px-6 py-12">
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex items-center gap-1 text-sm text-foreground-muted"
      >
        <Link href="/docs" className="hover:text-foreground">
          Docs
        </Link>
        <span aria-hidden="true">›</span>
        <Link href={`/docs/${quadrant}`} className="hover:text-foreground">
          {QUADRANT_LABELS[quadrant]}
        </Link>
        <span aria-hidden="true">›</span>
        <span className="line-clamp-1 text-foreground">
          {frontmatter.title}
        </span>
      </nav>

      <header className="mb-8 flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <QuadrantChip quadrant={quadrant} />
          <UpdatedStamp isoDate={frontmatter.updated} />
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground">
          {frontmatter.title}
        </h1>
        <p className="text-lg leading-7 text-foreground-muted">
          {frontmatter.description}
        </p>
      </header>

      <div className="text-foreground">{children}</div>

      {(prev || next) && (
        <footer className="mt-16 grid grid-cols-1 gap-3 border-t border-border pt-6 sm:grid-cols-2">
          {prev ? (
            <Link
              href={`/docs/${prev.quadrant}/${prev.slug}`}
              className="group flex items-center gap-3 rounded-lg border border-border px-4 py-3 hover:bg-background-secondary"
            >
              <ChevronLeft className="size-4 shrink-0 text-foreground-muted" />
              <div className="min-w-0">
                <div className="text-xs text-foreground-muted">Previous</div>
                <div className="truncate text-sm font-medium text-foreground">
                  {prev.frontmatter.title}
                </div>
              </div>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link
              href={`/docs/${next.quadrant}/${next.slug}`}
              className="group flex items-center justify-end gap-3 rounded-lg border border-border px-4 py-3 text-right hover:bg-background-secondary"
            >
              <div className="min-w-0">
                <div className="text-xs text-foreground-muted">Next</div>
                <div className="truncate text-sm font-medium text-foreground">
                  {next.frontmatter.title}
                </div>
              </div>
              <ChevronRight className="size-4 shrink-0 text-foreground-muted" />
            </Link>
          ) : (
            <span />
          )}
        </footer>
      )}
    </article>
  );
}
