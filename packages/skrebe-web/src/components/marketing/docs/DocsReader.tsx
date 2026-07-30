import Link from "next/link";
import type { ReactNode } from "react";
import { QuadrantChip } from "@/components/marketing/docs/QuadrantChip";
import { TocRail, type TocHeading } from "@/components/marketing/docs/TocRail";
import { NextArticleCard } from "@/components/marketing/docs/NextArticleCard";
import { CONTAINER, GUTTER } from "@/components/marketing/content";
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
  next: DocListEntry | null;
  headings: TocHeading[];
  readingTime: number;
  editUrl: string;
  children: ReactNode;
}

/** "Jul 29, 2026" — computed on the server, so no hydration mismatch. */
function formatUpdated(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function DocsReader({
  quadrant,
  frontmatter,
  next,
  headings,
  readingTime,
  editUrl,
  children,
}: DocsReaderProps) {
  return (
    // `flex-wrap`, never `wrap-reverse`: when the rail drops below the article
    // it must stay *after* it, matching the DOM order a screen reader follows.
    <div
      className={`${CONTAINER} ${GUTTER} flex flex-wrap items-start gap-[clamp(28px,4vw,56px)] pt-[clamp(28px,4vw,44px)] pb-[clamp(48px,7vw,80px)]`}
    >
      <article className="max-w-[720px] min-w-[300px] flex-[1_1_560px]">
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex flex-wrap items-center gap-2 text-[13px]"
        >
          <Link
            href="/docs"
            className="text-foreground-muted transition-colors duration-150 ease-out hover:text-foreground"
          >
            Docs
          </Link>
          <span aria-hidden="true" className="text-foreground-faint">
            ›
          </span>
          <Link
            href={`/docs/${quadrant}`}
            className="text-foreground-muted transition-colors duration-150 ease-out hover:text-foreground"
          >
            {QUADRANT_LABELS[quadrant]}
          </Link>
          <span aria-hidden="true" className="text-foreground-faint">
            ›
          </span>
          {/* Not truncated — the trailing crumb is the article you are on, and
              a `line-clamp-1` here cut long titles mid-word. */}
          <span className="text-foreground-faint">{frontmatter.title}</span>
        </nav>

        <div className="mb-3 flex flex-wrap items-center gap-3">
          <QuadrantChip quadrant={quadrant} />
          <span className="text-[12.5px] text-foreground-faint">
            Updated{" "}
            <time dateTime={frontmatter.updated}>
              {formatUpdated(frontmatter.updated)}
            </time>{" "}
            · {readingTime} min read
          </span>
        </div>

        <h1 className="text-[clamp(30px,3.8vw,40px)] leading-[1.08] font-extrabold tracking-[-0.035em] text-pretty">
          {frontmatter.title}
        </h1>
        <p className="mt-3 mb-8 text-[clamp(16px,1.5vw,18px)] leading-[1.55] text-foreground-muted">
          {frontmatter.description}
        </p>

        <div className="text-foreground">{children}</div>

        {next ? <NextArticleCard next={next} /> : null}
      </article>

      {/* Guarded here as well as inside TocRail: an empty `nav` still claims a
          210px flex basis, so a short article would render narrower for a rail
          that is not there.

          `top-20` = 80px = the same 56px header + 24px that `scroll-mt-20` on
          the article's h2s uses. Both derive from the one header height. */}
      {headings.length > 0 ? (
        <nav
          aria-label="On this page"
          className="sticky top-20 min-w-[190px] flex-[0_1_210px] self-start"
        >
          <TocRail headings={headings} editUrl={editUrl} />
        </nav>
      ) : null}
    </div>
  );
}
