import type { Metadata } from "next";
import Link from "next/link";
import { QUADRANT_LABELS, type Quadrant } from "@/lib/docs/types";
import { listDocsByQuadrant } from "@/lib/docs";

export const metadata: Metadata = {
  title: "Skrebe Docs — Tutorials, How-tos, References, Explanations",
  description:
    "Learn Skrebe — the local-first Markdown translation editor for English to Cape Verdean Kriolu (ALUPEC). Tutorials, how-tos, references, and explanations.",
};

const QUADRANT_TAGLINES: Record<Quadrant, string> = {
  tutorial: "Step-by-step lessons to learn Skrebe by doing.",
  "how-to": "Goal-oriented recipes for specific tasks.",
  reference: "Look up the details — providers, models, limits.",
  explanation: "The reasoning behind Skrebe's design choices.",
};

export default async function DocsLanding() {
  const grouped = await listDocsByQuadrant();
  const quadrants = Object.keys(grouped) as Quadrant[];

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-16">
      <header className="mb-12">
        <h1 className="text-4xl font-semibold tracking-tight text-foreground">
          Skrebe Docs
        </h1>
        <p className="mt-3 max-w-2xl text-lg leading-7 text-foreground-muted">
          Learn Skrebe by doing, look things up, and understand the why.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
        {quadrants.map((quadrant) => {
          const entries = grouped[quadrant];
          return (
            <section key={quadrant}>
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="text-xl font-semibold text-foreground">
                  <Link
                    href={`/docs/${quadrant}`}
                    className="hover:text-primary"
                  >
                    {QUADRANT_LABELS[quadrant]}
                  </Link>
                </h2>
                <span className="text-xs text-foreground-muted">
                  {entries.length} article{entries.length === 1 ? "" : "s"}
                </span>
              </div>
              <p className="mb-4 text-sm text-foreground-muted">
                {QUADRANT_TAGLINES[quadrant]}
              </p>
              {entries.length === 0 ? (
                <p className="rounded-md border border-dashed border-border bg-background-secondary p-4 text-sm text-foreground-muted">
                  Coming soon.
                </p>
              ) : (
                <ul className="space-y-3">
                  {entries.map((entry) => (
                    <li key={`${entry.quadrant}/${entry.slug}`}>
                      <Link
                        href={`/docs/${entry.quadrant}/${entry.slug}`}
                        className="block rounded-lg border border-border px-4 py-3 hover:bg-background-secondary"
                      >
                        <div className="text-sm font-medium text-foreground">
                          {entry.frontmatter.title}
                        </div>
                        <div className="mt-1 line-clamp-2 text-sm text-foreground-muted">
                          {entry.frontmatter.description}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
