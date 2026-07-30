import type { Quadrant } from "@/lib/docs/types";

/** The public repository. Also the target of the footer's "GitHub" link. */
export const REPO_URL = "https://github.com/deznode/papia-studio";

/** Where "Suggest a fix" sends people, on the landing page and in the ToC rail. */
export const ISSUES_URL = `${REPO_URL}/issues`;

/** The "Edit this page" target: an article's MDX source on the default branch. */
export function docEditUrl(quadrant: Quadrant, slug: string): string {
  return `${REPO_URL}/blob/main/packages/skrebe-web/content/docs/${quadrant}/${slug}.mdx`;
}
