import type { Metadata } from "next";
import { QUADRANTS, type Quadrant } from "@/lib/docs/types";
import { listDocsByQuadrant } from "@/lib/docs";
import { CONTAINER, GUTTER } from "@/components/marketing/content";
import { QuadrantSection } from "@/components/marketing/docs/QuadrantSection";
import {
  DocsSearchShell,
  type SearchEntry,
} from "@/components/marketing/docs/DocsSearchShell";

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

  // One source for both the grid and the filter — a second fetch is how a
  // client-side index drifts from what the page actually shows.
  const searchEntries: SearchEntry[] = QUADRANTS.flatMap((quadrant) =>
    grouped[quadrant].map((entry) => ({
      title: entry.frontmatter.title,
      description: entry.frontmatter.description,
      quadrant: entry.quadrant,
      href: `/docs/${entry.quadrant}/${entry.slug}`,
    }))
  );

  return (
    <div
      className={`${CONTAINER} ${GUTTER} pt-[clamp(40px,6vw,72px)] pb-[clamp(48px,7vw,80px)]`}
    >
      <DocsSearchShell
        entries={searchEntries}
        header={
          <div>
            <h1 className="text-[clamp(32px,4.4vw,46px)] leading-[1.02] font-extrabold tracking-[-0.04em]">
              Skrebe Docs
            </h1>
            <p className="mt-3 max-w-[52ch] text-[clamp(16px,1.5vw,18px)] leading-[1.5] text-foreground-muted">
              Learn Skrebe by doing, look things up, and understand the why.
            </p>
          </div>
        }
      >
        {/* Server-rendered; never ships as client JS.

            `min(340px,100%)` rather than a bare `340px`: an auto-fit track
            floor is a hard minimum, so below ~372px of viewport the grid stayed
            340px wide and pushed the page sideways. Clamping the floor to the
            container width lets the single column shrink instead. */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(340px,100%),1fr))] gap-[clamp(28px,4vw,48px)]">
          {QUADRANTS.map((quadrant) => (
            <QuadrantSection
              key={quadrant}
              quadrant={quadrant}
              description={QUADRANT_TAGLINES[quadrant]}
              entries={grouped[quadrant]}
            />
          ))}
        </div>
      </DocsSearchShell>
    </div>
  );
}
