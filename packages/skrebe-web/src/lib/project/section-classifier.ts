import picomatch from "picomatch";
import type { FileNode } from "@/lib/storage/adapter";

/**
 * One configured section in the project sidebar.
 *
 * `title` is the heading shown above the file list. `patterns` is one or more
 * picomatch globs evaluated against POSIX-style paths relative to the project
 * root (e.g. `drafts/**\/*.md`). A file is placed in the FIRST matching
 * section in declaration order, so put more specific sections before broader
 * ones.
 */
export interface SectionConfig {
  title: string;
  patterns: string[];
}

/**
 * One rendered section in the sidebar — a title plus the flat list of files
 * it owns. Files appear in the order they came in from `listFiles()`, which
 * the FS adapter sorts alphabetically.
 */
export interface Section {
  title: string;
  files: FileNode[];
}

/**
 * Convention-first defaults applied when no `papia.config.json` override is
 * provided. Mirrors the skola.dev usage: a `drafts/` folder for in-progress
 * lessons, with everything else falling through to a catch-all `Other` bucket.
 */
export const DEFAULT_SECTIONS: SectionConfig[] = [
  { title: "Drafts", patterns: ["drafts/**/*.md", "drafts/**/*.mdx"] },
];

/** Catch-all bucket for files that match no configured section. */
export const OTHER_SECTION_TITLE = "Other";

/**
 * Walk a `FileNode` tree and yield every file leaf in pre-order. Directories
 * are skipped — sections are addressed by file path, not folder path.
 */
function flattenFiles(nodes: FileNode[]): FileNode[] {
  const out: FileNode[] = [];
  for (const node of nodes) {
    if (node.kind === "file") {
      out.push(node);
    } else if (node.children) {
      out.push(...flattenFiles(node.children));
    }
  }
  return out;
}

/**
 * Group a flat or nested file tree into sections for the project sidebar.
 *
 * - Default sections route `drafts/**\/*.md`/`*.mdx` to "Drafts" and leave
 *   everything else for "Other".
 * - Pass `configOverride` (e.g. resolved from `papia.config.json`) to replace
 *   the defaults entirely — overrides do NOT extend the defaults so authors
 *   can fully control section order and matchers.
 * - Files match the FIRST configured section that fires; unmatched files go
 *   to "Other".
 * - Empty sections (including "Other" when nothing is unmatched) are dropped
 *   from the output so the sidebar never renders empty headers.
 */
export function classifySections(
  files: FileNode[],
  configOverride?: SectionConfig[]
): Section[] {
  const flat = flattenFiles(files);
  const sectionConfigs = configOverride ?? DEFAULT_SECTIONS;

  const matchers = sectionConfigs.map((config) => ({
    title: config.title,
    isMatch: picomatch(config.patterns, { dot: false }),
  }));

  const buckets = new Map<string, FileNode[]>();
  for (const config of sectionConfigs) {
    buckets.set(config.title, []);
  }
  const otherBucket: FileNode[] = [];

  for (const file of flat) {
    let placed = false;
    for (const matcher of matchers) {
      if (matcher.isMatch(file.path)) {
        buckets.get(matcher.title)!.push(file);
        placed = true;
        break;
      }
    }
    if (!placed) otherBucket.push(file);
  }

  const result: Section[] = [];
  for (const config of sectionConfigs) {
    const bucket = buckets.get(config.title)!;
    if (bucket.length > 0) result.push({ title: config.title, files: bucket });
  }
  if (otherBucket.length > 0) {
    result.push({ title: OTHER_SECTION_TITLE, files: otherBucket });
  }
  return result;
}
