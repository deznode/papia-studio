/**
 * Skip mask — character-indexed boolean overlay that marks document regions
 * where ALUPEC rules should NOT fire: fenced code blocks, inline code spans,
 * MDX/JSX expressions, HTML/JSX tags, and YAML frontmatter.
 *
 * The linter pipeline builds one mask per document and threads it into every
 * rule via `RuleContext.skipMask`. For pattern-based rules the pipeline filters
 * matches by mask before they reach annotations; for document-scope rules the
 * rule reads `ctx.skipMask` directly (see the AND-conjunction rules in
 * `rules/function-words.ts`).
 *
 * Heuristic, not a CommonMark/MDX AST — accepted for the purposes of a lint
 * rule. Known limitations: indented code blocks (4-space-leading) are not
 * skipped; nested fence delimiters can confuse the eager fence regex;
 * JSX/MDX expressions deeper than a single brace level are not skipped; HTML
 * attribute values containing `>` terminate the tag regex early.
 */

/**
 * Build a boolean "skip mask" the same length as the input text, where `1`
 * marks positions inside code fences, inline code, MDX frontmatter, JSX
 * expressions, or HTML/JSX tags, and `0` marks positions that should be
 * linted normally.
 */
export function buildSkipMask(text: string): Uint8Array {
  const mask = new Uint8Array(text.length);
  const markRange = (start: number, end: number) => {
    const stop = Math.min(end, text.length);
    for (let i = start; i < stop; i++) mask[i] = 1;
  };

  // Leading YAML/MDX frontmatter (only at the very start of the document).
  if (text.startsWith("---\n") || text.startsWith("---\r\n")) {
    const fm = text.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/);
    if (fm) markRange(0, fm[0].length);
  }

  // Fenced code blocks first (eager).
  for (const m of text.matchAll(/```[\s\S]*?```/g)) {
    if (m.index === undefined) continue;
    markRange(m.index, m.index + m[0].length);
  }

  // Inline code spans (single-line). Skip if start already inside a fence.
  for (const m of text.matchAll(/`[^`\n]+`/g)) {
    if (m.index === undefined) continue;
    if (mask[m.index]) continue;
    markRange(m.index, m.index + m[0].length);
  }

  // JSX/MDX expressions: {...} (single-level only — good enough for nudges).
  for (const m of text.matchAll(/\{[^{}]*\}/g)) {
    if (m.index === undefined) continue;
    if (mask[m.index]) continue;
    markRange(m.index, m.index + m[0].length);
  }

  // HTML / JSX tags (open or close): <foo bar=...>, </foo>.
  for (const m of text.matchAll(/<\/?[A-Za-z][^>]*>/g)) {
    if (m.index === undefined) continue;
    if (mask[m.index]) continue;
    markRange(m.index, m.index + m[0].length);
  }

  return mask;
}
