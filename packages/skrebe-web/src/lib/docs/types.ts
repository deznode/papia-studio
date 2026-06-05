export const QUADRANTS = [
  "tutorial",
  "how-to",
  "reference",
  "explanation",
] as const;

export type Quadrant = (typeof QUADRANTS)[number];

export const QUADRANT_LABELS: Record<Quadrant, string> = {
  tutorial: "Tutorial",
  "how-to": "How-to",
  reference: "Reference",
  explanation: "Explanation",
};

export interface DocFrontmatter {
  quadrant: Quadrant;
  title: string;
  description: string;
  order: number;
  updated: string;
  route?: string;
}

export interface DocListEntry {
  quadrant: Quadrant;
  slug: string;
  frontmatter: DocFrontmatter;
}

export interface DocFile extends DocListEntry {
  content: string;
}

export function isQuadrant(value: unknown): value is Quadrant {
  return (
    typeof value === "string" &&
    (QUADRANTS as readonly string[]).includes(value)
  );
}
