import { routing } from "@/i18n/routing";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { DocsReader } from "@/components/marketing/docs/DocsReader";
import { DocsLocaleNotice } from "@/components/marketing/docs/DocsLocaleNotice";
import { mdxComponents } from "@/lib/docs/mdx-components";
import { getDocBySlug, getNextInQuadrant, listDocs } from "@/lib/docs";
import { isQuadrant, type Quadrant } from "@/lib/docs/types";
import { extractH2Headings } from "@/lib/docs/headings";
import { estimateReadingTime } from "@/lib/docs/reading-time";
import { docEditUrl } from "@/lib/docs/links";

interface ArticlePageProps {
  params: Promise<{ quadrant: string; slug: string }>;
}

export async function generateStaticParams() {
  const entries = await listDocs();
  // Locale × quadrant × slug — the `[locale]` segment above adds a dimension.
  return routing.locales.flatMap((locale) =>
    entries.map((entry) => ({
      locale,
      quadrant: entry.quadrant,
      slug: entry.slug,
    }))
  );
}

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  const { quadrant, slug } = await params;
  if (!isQuadrant(quadrant)) return { title: "Skrebe Docs" };
  const doc = await getDocBySlug(quadrant as Quadrant, slug);
  if (!doc) return { title: "Not found — Skrebe Docs" };
  return {
    title: `${doc.frontmatter.title} — Skrebe Docs`,
    description: doc.frontmatter.description,
  };
}

export default async function DocArticlePage({ params }: ArticlePageProps) {
  const { quadrant, slug } = await params;
  if (!isQuadrant(quadrant)) notFound();
  const doc = await getDocBySlug(quadrant as Quadrant, slug);
  if (!doc) notFound();
  // Only this quadrant: the "next" step never crosses one, so listing all four
  // read and parsed 6–8 MDX files per request that were then filtered away.
  const inQuadrant = await listDocs(quadrant as Quadrant);
  const next = getNextInQuadrant(inQuadrant, {
    quadrant: quadrant as Quadrant,
    slug,
  });

  return (
    <DocsReader
      quadrant={doc.quadrant}
      slug={doc.slug}
      frontmatter={doc.frontmatter}
      next={next}
      headings={extractH2Headings(doc.content)}
      readingTime={estimateReadingTime(doc.content)}
      editUrl={docEditUrl(doc.quadrant, doc.slug)}
    >
      {/* Before the article, not after it: a reader must know what they are
          looking at before they read 800 words of it. `editUrl` above still
          points at the English GitHub source — that *is* the source. */}
      <DocsLocaleNotice quadrant={doc.quadrant} slug={doc.slug} />
      <MDXRemote
        source={doc.content}
        components={mdxComponents}
        options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }}
      />
    </DocsReader>
  );
}
