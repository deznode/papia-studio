import Link from "next/link";
import type { DocListEntry } from "@/lib/docs/types";

/**
 * One article in the hub.
 *
 * The anchor **is** the card, so the whole rectangle is the hit target and
 * there is exactly one tab stop per article. The title is an `<h3>` — the
 * audit found the hub's card titles were plain `div`s, which left the page
 * with no heading level below the quadrants (P2-1).
 *
 * The description renders in full: `line-clamp-2` used to truncate it, which
 * is the one place a reader decides whether an article is the one they want.
 */
export function ArticleCard({ entry }: { entry: DocListEntry }) {
  return (
    <Link
      href={`/docs/${entry.quadrant}/${entry.slug}`}
      className="block rounded-lg border border-border bg-card px-[18px] py-4 transition-[border-color,background] duration-150 ease-out hover:border-primary/35 hover:bg-background-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
    >
      <h3 className="mb-[5px] text-[14.5px] font-semibold text-foreground">
        {entry.frontmatter.title}
      </h3>
      <p className="text-[13.5px] leading-[1.5] text-foreground-muted">
        {entry.frontmatter.description}
      </p>
    </Link>
  );
}
