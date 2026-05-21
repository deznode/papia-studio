/**
 * Region extractor for Markdown / MDX documents.
 *
 * Splits a document into "lintable regions" — contiguous runs of prose that the
 * ALUPEC linter should scan — by stripping out constructs that must be left
 * alone:
 *   - YAML frontmatter (only at the very top of the document)
 *   - Fenced code blocks (``` and ~~~)
 *   - Inline code spans (`code`)
 *   - MDX expression containers (`{...}`)
 *
 * Each Region carries the *original* document offsets for its start/end so
 * downstream code can map annotation positions back to absolute character
 * positions in the source document.
 */

export interface Region {
  text: string;
  startOffset: number;
  endOffset: number;
}

interface ExclusionSpan {
  start: number;
  end: number;
}

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

const FENCED_CODE_RE =
  /(?<=^|\n)(?: {0,3})(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n(?: {0,3})\1[ \t]*(?=\n|$)|$)/g;

const INLINE_CODE_RE = /`+[^`\n]*?`+/g;

const MDX_EXPRESSION_RE = /\{[^{}\n]*\}/g;

function collectBlockExclusions(text: string): ExclusionSpan[] {
  const spans: ExclusionSpan[] = [];

  const fm = text.match(FRONTMATTER_RE);
  if (fm && fm.index === 0) {
    spans.push({ start: 0, end: fm[0].length });
  }

  for (const m of text.matchAll(FENCED_CODE_RE)) {
    if (m.index === undefined) continue;
    spans.push({ start: m.index, end: m.index + m[0].length });
  }

  return mergeSpans(spans, text);
}

function collectInlineExclusions(
  text: string,
  baseOffset: number,
  isMdx: boolean
): ExclusionSpan[] {
  const spans: ExclusionSpan[] = [];

  for (const m of text.matchAll(INLINE_CODE_RE)) {
    if (m.index === undefined) continue;
    spans.push({
      start: baseOffset + m.index,
      end: baseOffset + m.index + m[0].length,
    });
  }

  if (isMdx) {
    for (const m of text.matchAll(MDX_EXPRESSION_RE)) {
      if (m.index === undefined) continue;
      spans.push({
        start: baseOffset + m.index,
        end: baseOffset + m.index + m[0].length,
      });
    }
  }

  return mergeSpans(spans, text);
}

function mergeSpans(spans: ExclusionSpan[], text: string): ExclusionSpan[] {
  if (spans.length === 0) return spans;
  spans.sort((a, b) => a.start - b.start);

  const merged: ExclusionSpan[] = [];
  for (const span of spans) {
    const last = merged[merged.length - 1];
    if (last && span.start <= last.end) {
      if (span.end > last.end) last.end = span.end;
    } else {
      merged.push({ ...span });
    }
  }

  for (const span of merged) {
    if (span.end > text.length) span.end = text.length;
  }
  return merged;
}

export interface ExtractOptions {
  /**
   * Treat the document as MDX (also strips JSX expression containers).
   * Auto-detected by callers via filename extension.
   */
  mdx?: boolean;
}

export function extractLintableRegions(
  text: string,
  options: ExtractOptions = {}
): Region[] {
  if (text.length === 0) return [];

  const blockExclusions = collectBlockExclusions(text);

  const blockIncluded: ExclusionSpan[] = [];
  let cursor = 0;
  for (const span of blockExclusions) {
    if (span.start > cursor) {
      blockIncluded.push({ start: cursor, end: span.start });
    }
    cursor = Math.max(cursor, span.end);
  }
  if (cursor < text.length) {
    blockIncluded.push({ start: cursor, end: text.length });
  }

  const regions: Region[] = [];
  for (const block of blockIncluded) {
    const blockText = text.slice(block.start, block.end);
    const inlineExclusions = collectInlineExclusions(
      blockText,
      block.start,
      options.mdx ?? false
    );

    let subCursor = block.start;
    for (const span of inlineExclusions) {
      if (span.start > subCursor) {
        emitRegion(regions, text, subCursor, span.start);
      }
      subCursor = Math.max(subCursor, span.end);
    }
    if (subCursor < block.end) {
      emitRegion(regions, text, subCursor, block.end);
    }
  }

  return regions;
}

function emitRegion(
  regions: Region[],
  source: string,
  startOffset: number,
  endOffset: number
): void {
  const slice = source.slice(startOffset, endOffset);
  if (slice.trim().length === 0) return;
  regions.push({ text: slice, startOffset, endOffset });
}

/**
 * Convert a 0-based character offset into the document into a (line, column)
 * pair. Both `line` and `character` are 0-based to match VS Code's `Position`
 * conventions.
 *
 * `\r\n` line endings: the `\r` belongs to the preceding line; the `\n`
 * advances the line counter.
 */
export function mapCharOffsetToLineCol(
  text: string,
  offset: number
): { line: number; character: number } {
  if (offset <= 0) return { line: 0, character: 0 };

  const clamped = Math.min(offset, text.length);
  let line = 0;
  let lastNewline = -1;

  for (let i = 0; i < clamped; i++) {
    if (text.charCodeAt(i) === 10 /* \n */) {
      line++;
      lastNewline = i;
    }
  }

  return { line, character: clamped - lastNewline - 1 };
}

/**
 * Inverse of `mapCharOffsetToLineCol`. Used by tests to round-trip positions.
 */
export function lineColToCharOffset(
  text: string,
  position: { line: number; character: number }
): number {
  if (position.line < 0) return 0;

  let currentLine = 0;
  let lineStart = 0;
  for (let i = 0; i < text.length; i++) {
    if (currentLine === position.line) {
      return Math.min(lineStart + position.character, text.length);
    }
    if (text.charCodeAt(i) === 10) {
      currentLine++;
      lineStart = i + 1;
    }
  }

  if (currentLine === position.line) {
    return Math.min(lineStart + position.character, text.length);
  }

  return text.length;
}
