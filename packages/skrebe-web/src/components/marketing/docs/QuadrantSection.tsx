import { QUADRANT_LABELS, type Quadrant } from "@/lib/docs/types";
import type { DocListEntry } from "@/lib/docs/types";
import { ArticleCard } from "./ArticleCard";
import { NewHereBox } from "./NewHereBox";

/**
 * One Diátaxis quadrant: heading, count, description, its articles.
 *
 * The `h2` is a plain heading, not a link. It used to wrap a link to
 * `/docs/{quadrant}`, which put a second navigation target on a page whose
 * cards already link to every article that page would list.
 */
export function QuadrantSection({
  quadrant,
  description,
  entries,
}: {
  quadrant: Quadrant;
  description: string;
  entries: DocListEntry[];
}) {
  const count = entries.length;

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3 border-b border-border pb-3">
        <h2 className="text-[20px] font-bold tracking-[-0.02em]">
          {QUADRANT_LABELS[quadrant]}
        </h2>
        <span className="font-mono text-[11px] text-foreground-faint">
          {count} {count === 1 ? "article" : "articles"}
        </span>
      </div>

      <p className="mt-3.5 mb-3.5 text-[14px] leading-[1.55] text-foreground-muted">
        {description}
      </p>

      {count === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-background-secondary px-[18px] py-4 text-[13.5px] text-foreground-muted">
          Coming soon.
        </p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {entries.map((entry) => (
            <ArticleCard
              key={`${entry.quadrant}/${entry.slug}`}
              href={`/docs/${entry.quadrant}/${entry.slug}`}
              title={entry.frontmatter.title}
              description={entry.frontmatter.description}
            />
          ))}
        </div>
      )}

      {/* Only while Explanation is a single article — once it grows, the
          column stands on its own and the box would be noise. */}
      {quadrant === "explanation" && count === 1 ? <NewHereBox /> : null}
    </section>
  );
}
