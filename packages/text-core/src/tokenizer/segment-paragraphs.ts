/**
 * Markdown-aware paragraph segmenter.
 *
 * Splits a Markdown / MDX document into addressable prose paragraphs while
 * skipping constructs the proofreader must not touch:
 *
 *   - YAML frontmatter (only at the very top of the document)
 *   - Fenced code blocks (``` and ~~~)
 *   - MDX JSX expression containers (`{...}`) and bare JSX-only lines
 *   - Inline code spans (`code`) — kept inside the paragraph, never split
 *
 * Each returned `ProseParagraph` carries the *original* document offsets so
 * downstream code (paragraph-hash, stale detection, CM6 decorations) can map
 * back to absolute character positions in the source.
 *
 * Paragraph classification:
 *   - `prose`        — regular Markdown prose
 *   - `list-item`    — one entry per list line (`-` / `*` / `+` / `N.`)
 *   - `blockquote`   — a contiguous `>` block, emitted as one entry
 */

import type { ProseParagraph } from "./types.js";

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

const FENCED_CODE_RE =
  /(?<=^|\n)(?: {0,3})(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n(?: {0,3})\1[ \t]*(?=\n|$)|$)/g;

const MDX_EXPRESSION_LINE_RE = /^\s*\{[^{}\n]*\}\s*$/;
const MDX_JSX_LINE_RE = /^\s*<\/?[A-Za-z][^>]*>\s*$/;

const LIST_ITEM_RE = /^\s*(?:[-*+]|\d+[.)])\s+\S/;
const BLOCKQUOTE_RE = /^\s*>/;

interface ExclusionSpan {
  start: number;
  end: number;
}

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

function classifyBlock(
  lines: readonly string[]
): ProseParagraph["kind"] | "list-block" {
  // A block where EVERY line is a list-item gets exploded one paragraph
  // per line (FR-001 addressability). Otherwise the block is a single unit.
  if (lines.every((line) => LIST_ITEM_RE.test(line))) return "list-block";
  if (lines.every((line) => BLOCKQUOTE_RE.test(line))) return "blockquote";
  return "prose";
}

function isMdxOnlyLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  return MDX_EXPRESSION_LINE_RE.test(line) || MDX_JSX_LINE_RE.test(line);
}

interface PendingBlock {
  lines: string[];
  /**
   * Per-line separator that originally followed each line within the block.
   * `lines[i]` was followed by `eols[i]` in the source. Only entries
   * `eols[0..lines.length - 2]` are used when joining (the trailing entry
   * is the separator before the block terminator and is discarded).
   * Preserved so multi-line prose/blockquote paragraphs round-trip CRLF
   * input — without this, the LF-only join produced a `proposal.before`
   * that no longer matched the live editor slice and the proofread apply
   * path silently marked the proposal stale.
   */
  eols: string[];
  startOffset: number;
  endOffset: number;
}

/**
 * Walk a slice of source text (already free of frontmatter / fenced code)
 * and split it into paragraph blocks at blank-line boundaries. MDX-only
 * lines are treated as block terminators (they sit between paragraphs but
 * are themselves not emitted).
 */
function collectBlocks(
  source: string,
  sliceStart: number,
  sliceEnd: number
): PendingBlock[] {
  const blocks: PendingBlock[] = [];
  let current: PendingBlock | null = null;

  let lineStart = sliceStart;
  while (lineStart < sliceEnd) {
    let lineEnd = lineStart;
    while (lineEnd < sliceEnd && source.charCodeAt(lineEnd) !== 10 /* \n */) {
      lineEnd++;
    }

    const raw = source.slice(lineStart, lineEnd);
    // Strip a trailing `\r` so CRLF docs match LF for content comparisons.
    const hadCr = raw.length > 0 && raw.charCodeAt(raw.length - 1) === 13;
    const line = hadCr ? raw.slice(0, -1) : raw;
    const consumedNewline = lineEnd < sliceEnd;
    const eol: "\r\n" | "\n" | "" = consumedNewline
      ? hadCr
        ? "\r\n"
        : "\n"
      : "";

    const isBlank = line.trim().length === 0;
    const isMdxOnly = isMdxOnlyLine(line);

    if (isBlank || isMdxOnly) {
      if (current) {
        blocks.push(current);
        current = null;
      }
    } else {
      if (!current) {
        current = {
          lines: [],
          eols: [],
          startOffset: lineStart,
          endOffset: lineEnd,
        };
      }
      current.lines.push(line);
      current.eols.push(eol);
      // For CRLF lines we already stripped the `\r` for content comparison,
      // so the paragraph's content end is one byte before the terminating
      // `\n`. Without this adjustment, `text.slice(startOffset, endOffset)`
      // would include the trailing `\r` and break the round-trip invariant.
      current.endOffset = hadCr ? lineEnd - 1 : lineEnd;
    }

    // Advance past the newline (if any).
    lineStart = lineEnd < sliceEnd ? lineEnd + 1 : lineEnd;
  }

  if (current) blocks.push(current);
  return blocks;
}

export function segmentParagraphs(text: string): ProseParagraph[] {
  if (!text) return [];

  // Normalize is not destructive — we use the source verbatim for offsets,
  // but compare against `\n` line breaks by stripping `\r` per-line above.
  const exclusions = collectBlockExclusions(text);

  const lintable: ExclusionSpan[] = [];
  let cursor = 0;
  for (const span of exclusions) {
    if (span.start > cursor) lintable.push({ start: cursor, end: span.start });
    cursor = Math.max(cursor, span.end);
  }
  if (cursor < text.length) lintable.push({ start: cursor, end: text.length });

  const paragraphs: ProseParagraph[] = [];
  let index = 0;

  for (const region of lintable) {
    const blocks = collectBlocks(text, region.start, region.end);

    for (const block of blocks) {
      const kind = classifyBlock(block.lines);

      if (kind === "list-block") {
        // Explode list items one entry per line so the proofreader can target
        // single items. Line offsets are recomputed from the line text length
        // + walking the source so we don't pay regex costs per item.
        let lineOffset = block.startOffset;
        for (const line of block.lines) {
          const lineEnd = lineOffset + line.length;
          const trimmed = line.trim();
          if (trimmed.length > 0) {
            paragraphs.push({
              index: index++,
              text: trimmed,
              kind: "list-item",
              startOffset: lineOffset + (line.length - line.trimStart().length),
              endOffset: lineEnd - (line.length - line.trimEnd().length),
            });
          }
          // +1 for the consumed `\n` (or end-of-region).
          lineOffset = lineEnd + 1;
          // Account for a trailing `\r\n` that we already stripped on read —
          // the source still has both bytes so the next line starts one further.
          if (
            lineOffset < text.length &&
            text.charCodeAt(lineOffset - 1) === 13
          ) {
            lineOffset++;
          }
        }
        continue;
      }

      // Rejoin with each line's original separator so the resulting text
      // matches `source.slice(startOffset, endOffset)` byte-for-byte on
      // CRLF documents. The terminal eol (block.eols[last]) is the
      // separator BEFORE the block terminator and is not part of the
      // paragraph text.
      let joinedRaw = "";
      for (let i = 0; i < block.lines.length; i++) {
        if (i > 0) joinedRaw += block.eols[i - 1];
        joinedRaw += block.lines[i];
      }
      const trimmed = joinedRaw.trim();
      if (!trimmed) continue;

      const leadingWs = joinedRaw.length - joinedRaw.trimStart().length;
      const trailingWs = joinedRaw.length - joinedRaw.trimEnd().length;

      paragraphs.push({
        index: index++,
        text: trimmed,
        kind,
        startOffset: block.startOffset + leadingWs,
        endOffset: block.endOffset - trailingWs,
      });
    }
  }

  return paragraphs;
}
