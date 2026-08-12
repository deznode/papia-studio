import { Link } from "@/i18n/navigation";

/**
 * One article, in the hub grid and in the search results.
 *
 * The anchor **is** the card, so the whole rectangle is the hit target and
 * there is exactly one tab stop per article. The title is an `<h3>` — the
 * audit found the hub's card titles were plain `div`s, which left the page
 * with no heading level below the quadrants (P2-1).
 *
 * The description renders in full: `line-clamp-2` used to truncate it, which
 * is the one place a reader decides whether an article is the one they want.
 *
 * Takes the four fields both callers hold rather than a `DocListEntry`: the
 * search shell has a flattened index, and typing this to the richer shape is
 * what made it render its own copy of this card.
 */
export function ArticleCard({
  href,
  title,
  description,
  quadrantLabel,
}: {
  href: string;
  title: string;
  description: string;
  /** Shown in search results, where cards from all four quadrants mix. */
  quadrantLabel?: string;
}) {
  return (
    <Link
      href={href}
      className="block rounded-lg border border-border bg-card px-[18px] py-4 transition-[border-color,background] duration-150 ease-out hover:border-primary/35 hover:bg-background-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
    >
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="text-[14.5px] font-semibold text-foreground">{title}</h3>
        {quadrantLabel ? (
          <span className="font-mono text-[11px] text-foreground-faint">
            {quadrantLabel}
          </span>
        ) : null}
      </div>
      <p className="mt-[5px] text-[13.5px] leading-[1.5] text-foreground-muted">
        {description}
      </p>
    </Link>
  );
}
