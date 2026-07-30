import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import matter from "gray-matter";
import {
  QUADRANTS,
  type DocFile,
  type DocFrontmatter,
  type DocListEntry,
  type Quadrant,
  isQuadrant,
} from "./types";

export const CONTENT_ROOT = path.join(process.cwd(), "content", "docs");

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DESCRIPTION_MAX_LEN = 160;

/** Lowercase kebab-case, the shape every file under `content/docs/*` uses. */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

class FrontmatterError extends Error {
  constructor(filePath: string, message: string) {
    super(`${filePath}: ${message}`);
    this.name = "FrontmatterError";
  }
}

function assertFrontmatter(
  filePath: string,
  raw: Record<string, unknown>
): DocFrontmatter {
  const { quadrant, title, description, order, updated, route } = raw;

  if (!isQuadrant(quadrant)) {
    throw new FrontmatterError(
      filePath,
      `frontmatter.quadrant must be one of ${QUADRANTS.join(", ")}`
    );
  }
  if (typeof title !== "string" || !title.trim()) {
    throw new FrontmatterError(filePath, "frontmatter.title is required");
  }
  if (typeof description !== "string" || !description.trim()) {
    throw new FrontmatterError(filePath, "frontmatter.description is required");
  }
  if (description.length > DESCRIPTION_MAX_LEN) {
    throw new FrontmatterError(
      filePath,
      `frontmatter.description must be ≤ ${DESCRIPTION_MAX_LEN} chars (got ${description.length})`
    );
  }
  if (typeof order !== "number" || !Number.isInteger(order)) {
    throw new FrontmatterError(
      filePath,
      "frontmatter.order must be an integer"
    );
  }
  const updatedString =
    updated instanceof Date ? updated.toISOString().slice(0, 10) : updated;
  if (typeof updatedString !== "string" || !ISO_DATE_RE.test(updatedString)) {
    throw new FrontmatterError(
      filePath,
      "frontmatter.updated must be an ISO date YYYY-MM-DD"
    );
  }
  if (route !== undefined && typeof route !== "string") {
    throw new FrontmatterError(filePath, "frontmatter.route must be a string");
  }

  return {
    quadrant,
    title,
    description,
    order,
    updated: updatedString,
    ...(typeof route === "string" ? { route } : {}),
  };
}

function parseDoc(
  filePath: string,
  quadrant: Quadrant,
  slug: string,
  raw: string
): DocFile {
  const parsed = matter(raw);
  const frontmatter = assertFrontmatter(
    filePath,
    parsed.data as Record<string, unknown>
  );
  if (frontmatter.quadrant !== quadrant) {
    throw new FrontmatterError(
      filePath,
      `frontmatter.quadrant (${frontmatter.quadrant}) does not match directory (${quadrant})`
    );
  }
  return { quadrant, slug, frontmatter, content: parsed.content };
}

/**
 * `cache()` because an article route reads the same file twice — once in
 * `generateMetadata`, once in the page. Next dedupes `fetch`, not `readFile`,
 * so without this every article view parses its MDX and validates its
 * frontmatter twice. Costs nothing when there is only one caller.
 */
export const getDocBySlug = cache(async function getDocBySlug(
  quadrant: Quadrant,
  slug: string
): Promise<DocFile | null> {
  // `slug` is a route param and reaches `path.join`, which normalizes `../`
  // rather than rejecting it. Allow-list it the same way `isQuadrant()` gates
  // the sibling segment — without this, a request can drive `readFile` at an
  // arbitrary path and distinguish existing files (500) from missing ones (404).
  if (!SLUG_PATTERN.test(slug)) return null;
  const filePath = path.join(CONTENT_ROOT, quadrant, `${slug}.mdx`);
  let raw: string;
  try {
    raw = await fs.readFile(filePath, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
  return parseDoc(filePath, quadrant, slug, raw);
});

async function listQuadrant(quadrant: Quadrant): Promise<DocListEntry[]> {
  const dir = path.join(CONTENT_ROOT, quadrant);
  let files: string[];
  try {
    files = await fs.readdir(dir);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
  const entries: DocListEntry[] = [];
  for (const file of files) {
    if (!file.endsWith(".mdx")) continue;
    const slug = file.replace(/\.mdx$/, "");
    const filePath = path.join(dir, file);
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = matter(raw);
    const frontmatter = assertFrontmatter(
      filePath,
      parsed.data as Record<string, unknown>
    );
    entries.push({ quadrant, slug, frontmatter });
  }
  return entries;
}

/** Cached per request, for the same reason as `getDocBySlug`. */
export const listDocs = cache(async function listDocs(
  quadrant?: Quadrant
): Promise<DocListEntry[]> {
  const targetQuadrants = quadrant ? [quadrant] : QUADRANTS;
  const groups = await Promise.all(targetQuadrants.map(listQuadrant));
  const all = groups.flat();
  all.sort((a, b) => {
    if (a.quadrant !== b.quadrant) {
      return QUADRANTS.indexOf(a.quadrant) - QUADRANTS.indexOf(b.quadrant);
    }
    return a.frontmatter.order - b.frontmatter.order;
  });
  return all;
});

export async function listDocsByQuadrant(): Promise<
  Record<Quadrant, DocListEntry[]>
> {
  const all = await listDocs();
  const grouped = Object.fromEntries(
    QUADRANTS.map((q) => [q, [] as DocListEntry[]])
  ) as Record<Quadrant, DocListEntry[]>;
  for (const entry of all) {
    grouped[entry.quadrant].push(entry);
  }
  return grouped;
}

/**
 * The next article in the same quadrant, in `order`.
 *
 * Forward only: the reader's back-link is the breadcrumb, so the article
 * footer offers a single step onward (see `NextArticleCard`).
 */
export function getNextInQuadrant(
  entries: DocListEntry[],
  current: { quadrant: Quadrant; slug: string }
): DocListEntry | null {
  const inQuadrant = entries.filter((e) => e.quadrant === current.quadrant);
  const idx = inQuadrant.findIndex((e) => e.slug === current.slug);
  if (idx === -1) return null;
  return inQuadrant[idx + 1] ?? null;
}

export { QUADRANTS, isQuadrant } from "./types";
export type { DocFile, DocFrontmatter, DocListEntry, Quadrant } from "./types";
