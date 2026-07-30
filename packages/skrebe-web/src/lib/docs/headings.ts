import { headingTextToSlug } from "@/lib/docs/slugify";
import { FENCE_RE, bodyLines } from "@/lib/docs/markdown-scan";

export interface DocHeading {
  id: string;
  text: string;
}

/** ATX h2, optionally closed (`## Foo ##`). `###` and `##Foo` do not match. */
const H2_RE = /^ {0,3}##\s+(.+?)\s*#*\s*$/;

/** Inline markup that should not leak into a ToC label. */
function stripInlineMarkdown(text: string): string {
  return (
    text
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1") // image → alt text
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // link → link text
      .replace(/`([^`]+)`/g, "$1") // inline code
      .replace(/\*\*([^*]+)\*\*/g, "$1") // bold
      .replace(/(?<!\w)__([^_]+)__(?!\w)/g, "$1")
      .replace(/\*([^*]+)\*/g, "$1") // italic
      // Underscore emphasis only at word boundaries, so snake_case survives.
      .replace(/(?<!\w)_([^_]+)_(?!\w)/g, "$1")
      .trim()
  );
}

/**
 * The article's `h2` headings, in document order, for the "On this page" rail.
 *
 * Ids come from the same `headingTextToSlug` the MDX renderer feeds to
 * `HeadingAnchor` — that shared call is the only thing preventing the rail's
 * hrefs from drifting away from the rendered heading ids. Do not reimplement
 * slugification here.
 */
export function extractH2Headings(rawMdx: string): DocHeading[] {
  const headings: DocHeading[] = [];
  let inFence = false;

  for (const line of bodyLines(rawMdx)) {
    if (FENCE_RE.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = H2_RE.exec(line);
    if (!match) continue;

    const text = stripInlineMarkdown(match[1] ?? "");
    if (!text) continue;

    headings.push({ id: headingTextToSlug(text), text });
  }

  return headings;
}
