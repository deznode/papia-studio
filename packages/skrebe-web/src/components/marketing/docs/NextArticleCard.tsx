import { Link } from "@/i18n/navigation";
import type { DocListEntry } from "@/lib/docs/types";
import { HoverCard } from "@/components/marketing/primitives/HoverCard";

/**
 * A single forward step at the end of an article.
 *
 * Replaces the prev/next two-up grid: in a quadrant read in `order`, the only
 * move a reader wants is the next one, and the back-link is the breadcrumb.
 */
export function NextArticleCard({ next }: { next: DocListEntry }) {
  return (
    <HoverCard asChild className="mt-12 block rounded-lg">
      <Link
        href={`/docs/${next.quadrant}/${next.slug}`}
        className="flex flex-wrap items-center justify-between gap-4 px-[18px] py-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        <span className="flex flex-col gap-0.5">
          <span className="text-[11.5px] text-foreground-faint">Next</span>
          <span className="text-[14.5px] font-semibold text-foreground">
            {next.frontmatter.title}
          </span>
        </span>
        <span aria-hidden="true" className="text-foreground-faint">
          →
        </span>
      </Link>
    </HoverCard>
  );
}
