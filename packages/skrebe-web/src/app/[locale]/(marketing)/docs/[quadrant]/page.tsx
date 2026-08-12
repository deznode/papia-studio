import { routing } from "@/i18n/routing";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import {
  QUADRANTS,
  QUADRANT_LABELS,
  isQuadrant,
  type Quadrant,
} from "@/lib/docs/types";
import { listDocs } from "@/lib/docs";

interface QuadrantPageProps {
  params: Promise<{ quadrant: string }>;
}

export async function generateStaticParams() {
  // The `[locale]` segment sits above this one, so the params are the product
  // of both — returning `quadrant` alone would under-declare the route.
  return routing.locales.flatMap((locale) =>
    QUADRANTS.map((quadrant) => ({ locale, quadrant }))
  );
}

export async function generateMetadata({
  params,
}: QuadrantPageProps): Promise<Metadata> {
  const { quadrant } = await params;
  if (!isQuadrant(quadrant)) return { title: "Skrebe Docs" };
  return {
    title: `${QUADRANT_LABELS[quadrant]} — Skrebe Docs`,
    description: `${QUADRANT_LABELS[quadrant]} articles for Skrebe.`,
  };
}

export default async function QuadrantIndex({ params }: QuadrantPageProps) {
  const { quadrant } = await params;
  if (!isQuadrant(quadrant)) notFound();
  const entries = await listDocs(quadrant as Quadrant);

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-12">
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex items-center gap-1 text-sm text-foreground-muted"
      >
        <Link href="/docs" className="hover:text-foreground">
          Docs
        </Link>
        <span aria-hidden="true">›</span>
        <span className="text-foreground">{QUADRANT_LABELS[quadrant]}</span>
      </nav>

      <header className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          {QUADRANT_LABELS[quadrant]}
        </h1>
      </header>

      {entries.length === 0 ? (
        <p className="rounded-md border border-dashed border-border bg-background-secondary p-6 text-sm text-foreground-muted">
          No articles in this quadrant yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {entries.map((entry) => (
            <li key={`${entry.quadrant}/${entry.slug}`}>
              <Link
                href={`/docs/${entry.quadrant}/${entry.slug}`}
                className="block rounded-lg border border-border px-4 py-4 hover:bg-background-secondary"
              >
                <div className="text-base font-medium text-foreground">
                  {entry.frontmatter.title}
                </div>
                <div className="mt-1 text-sm leading-6 text-foreground-muted">
                  {entry.frontmatter.description}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
