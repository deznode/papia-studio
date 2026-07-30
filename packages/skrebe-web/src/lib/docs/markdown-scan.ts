/**
 * Line-level markdown scanning shared by the ToC and read-time helpers.
 *
 * Both need the same two answers — "where does the body start?" and "is this
 * line inside a code fence?" — and both are load-bearing for correctness
 * (a `## ` in a shell comment is not a heading; 400 words of sample code is
 * not 2 minutes of reading). Keeping the rules in one place stops the two
 * callers from drifting apart.
 */

/** An opening or closing fence: ``` or ~~~, with up to 3 leading spaces. */
export const FENCE_RE = /^ {0,3}(?:`{3,}|~{3,})/;

/**
 * The document's lines with YAML front-matter removed.
 *
 * An unterminated leading `---` is treated as body content, matching how
 * gray-matter parses the same file.
 */
export function bodyLines(rawMdx: string): string[] {
  const lines = rawMdx.split("\n");
  if (lines[0]?.trim() !== "---") return lines;
  const closing = lines.findIndex((line, i) => i > 0 && line.trim() === "---");
  return closing === -1 ? lines : lines.slice(closing + 1);
}
