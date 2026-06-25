/**
 * Spec 057 (TM panel, G7) — insert-from-memory + band utilities.
 *
 * Two concerns, both pure / DOM-free so the panel and editor host can share
 * them and they stay trivially unit-testable:
 *
 * 1. **Band mapping** — the design's three confidence bands (exact / high /
 *    low) and the styles that drive each row's left bar + chip. Stored
 *    `TMEntry`s carry no band (only a `confidence`); `tmLookup` *results* carry
 *    a 4-value `TMBand`. `confidenceToBand` derives a browse-row band from the
 *    entry's confidence; `lookupBandToDisplayBand` collapses a lookup band the
 *    same way `tm-gutter.ts` `bandToClass` does (95-99 + 85-94 → high).
 *
 * 2. **Insert dispatch** — `replaceParagraphAtOffset` writes a stored target
 *    into the target document's active paragraph. It segments with
 *    `deriveSegments` (blank-line split) — the *same* model TM ingestion and
 *    `getSegmentAtPosition` use — so its `[start, end]` range matches a
 *    `SegmentWithPosition`. Unlike the proofread apply path (which stores
 *    offsets at proposal-generation time and must hash-guard against
 *    intervening edits), TM insert is immediate: we re-segment the live
 *    document at dispatch time, so `from/to` are always correct for the current
 *    doc. The only race worth guarding is the rare "paragraph changed between
 *    render and click" case — a sync `expectedText` check (proofread's slice
 *    check #2, minus the async hash layer) covers it. Blank target paragraphs
 *    yield no segment, so the function returns `false`; the host then falls
 *    back to a cursor-line insert.
 */

import type { EditorView } from "@codemirror/view";
import { deriveSegments, type TMBand } from "@papia/text-core";

/** The three confidence bands the design renders. */
export type DisplayBand = "exact" | "high" | "low";

/** userEvent tag on the insert transaction (lets editor listeners exempt it). */
export const TM_INSERT_USER_EVENT = "tm.insert";

/**
 * Derive a browse-row band from a stored entry's `confidence` (0–1).
 * Approved entries (the common case) sit at 1.0 → exact/100%.
 */
export function confidenceToBand(confidence: number): DisplayBand {
  if (confidence >= 1) return "exact";
  if (confidence >= 0.85) return "high";
  return "low";
}

/**
 * Collapse a `tmLookup` result band (4 values) into a display band (3 values),
 * matching `tm-gutter.ts` `bandToClass`.
 */
export function lookupBandToDisplayBand(band: TMBand): DisplayBand {
  switch (band) {
    case "100%":
      return "exact";
    case "95-99%":
    case "85-94%":
      return "high";
    case "75-84%":
      return "low";
  }
}

/**
 * Per-band visual tokens (left bar colour, chip background, chip text), lifted
 * verbatim from the design handoff band table. Expressed as raw CSS values so
 * the panel can apply them inline (the relative `oklch(from …)` syntax does not
 * round-trip cleanly through Tailwind arbitrary classes). Semantic tokens keep
 * the panel theme-aware.
 */
export const DISPLAY_BAND_STYLES: Record<
  DisplayBand,
  { bar: string; chipBg: string; chipText: string }
> = {
  exact: {
    bar: "var(--success)",
    chipBg: "oklch(from var(--success) l c h / 0.14)",
    chipText: "var(--success)",
  },
  high: {
    bar: "oklch(0.72 0.16 70)",
    chipBg: "oklch(from var(--accent) l c h / 0.2)",
    chipText: "oklch(0.46 0.13 68)",
  },
  low: {
    bar: "var(--border-muted)",
    chipBg: "var(--background-tertiary)",
    chipText: "var(--foreground-muted)",
  },
};

export interface ReplaceParagraphOptions {
  /**
   * When set, the live paragraph at `offset` must equal this text or the insert
   * is skipped (returns `false`). Guards the rare race where the paragraph
   * changed between the panel rendering its matches and the user clicking
   * Insert.
   */
  expectedText?: string;
  /** Overrides the transaction's userEvent tag (default `tm.insert`). */
  userEvent?: string;
}

/**
 * Replace the target paragraph containing `offset` with `text` via a single
 * CM6 transaction. Returns `true` if a paragraph was found (and the optional
 * `expectedText` guard passed) and the dispatch fired, `false` otherwise — the
 * caller can surface a "couldn't insert" hint without try/catch.
 */
export function replaceParagraphAtOffset(
  view: EditorView,
  offset: number,
  text: string,
  options: ReplaceParagraphOptions = {}
): boolean {
  const docText = view.state.doc.toString();
  const para = deriveSegments(docText).find(
    (p) => offset >= p.start && offset <= p.end
  );
  if (!para) return false;

  if (
    options.expectedText !== undefined &&
    para.text !== options.expectedText
  ) {
    return false;
  }

  view.dispatch({
    changes: { from: para.start, to: para.end, insert: text },
    userEvent: options.userEvent ?? TM_INSERT_USER_EVENT,
  });
  return true;
}
