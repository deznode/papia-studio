import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { DocsReader } from "@/components/marketing/docs/DocsReader";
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
  return entries.map((entry) => ({
    quadrant: entry.quadrant,
    slug: entry.slug,
  }));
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
      <MDXRemote
        source={doc.content}
        components={mdxComponents}
        options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }}
      />
    </DocsReader>
  );
}
