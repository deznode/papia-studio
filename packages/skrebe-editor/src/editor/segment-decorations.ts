import { StateField, StateEffect } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView } from "@codemirror/view";
import type { ReviewStatus } from "@papia/text-core";

/** Segment decoration data passed from React */
export interface SegmentDecoration {
  /** Start character offset in the document */
  start: number;
  /** End character offset in the document (exclusive) */
  end: number;
  /**
   * Durable review status (spec 058 — sourced from `review.units`, both modes).
   * `reviewed` renders the blessed-line class; `edited` the in-progress class.
   */
  status: ReviewStatus;
}

/** StateEffect to update segment decorations */
export const setSegmentDecorations = StateEffect.define<SegmentDecoration[]>();

/** Line decoration marks by status (class names kept stable for CSS). */
const approvedLine = Decoration.line({ class: "cm-segment-approved" });
const editedLine = Decoration.line({ class: "cm-segment-edited" });

/**
 * Build line decorations from segment data.
 *
 * For each segment range, applies a line decoration to every line
 * that falls within the range. Draft segments get no decoration.
 */
function buildSegmentDecorations(
  segments: SegmentDecoration[],
  doc: {
    length: number;
    lineAt(pos: number): { from: number; to: number; number: number };
    lines: number;
    line(n: number): { from: number };
  }
): DecorationSet {
  if (doc.length === 0) return Decoration.none;

  const lineDecos: { pos: number; deco: Decoration }[] = [];

  for (const seg of segments) {
    let deco: Decoration | null = null;
    if (seg.status === "reviewed") deco = approvedLine;
    else if (seg.status === "edited") deco = editedLine;

    if (!deco) continue;

    // Clamp positions to document bounds
    const clampedStart = Math.min(seg.start, doc.length - 1);
    const clampedEnd = Math.max(0, Math.min(seg.end - 1, doc.length - 1));

    const startLine = doc.lineAt(clampedStart);
    const endLine = doc.lineAt(clampedEnd);

    for (let lineNum = startLine.number; lineNum <= endLine.number; lineNum++) {
      const line = doc.line(lineNum);
      lineDecos.push({ pos: line.from, deco });
    }
  }

  // Sort by position (required by RangeSetBuilder)
  lineDecos.sort((a, b) => a.pos - b.pos);

  // Deduplicate: keep only one decoration per line position
  const seen = new Set<number>();
  const unique = lineDecos.filter((d) => {
    if (seen.has(d.pos)) return false;
    seen.add(d.pos);
    return true;
  });

  return Decoration.set(
    unique.map((d) => d.deco.range(d.pos)),
    true
  );
}

/**
 * StateField that tracks segment line decorations.
 *
 * Updates when:
 * - setSegmentDecorations effect is dispatched
 * - Document changes (maps decorations through changes)
 */
export const segmentField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },

  update(decorations, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setSegmentDecorations)) {
        return buildSegmentDecorations(effect.value, transaction.state.doc);
      }
    }

    if (transaction.docChanged) {
      return decorations.map(transaction.changes);
    }

    return decorations;
  },

  provide: (field) => EditorView.decorations.from(field),
});

/**
 * Dispatch segment decoration updates to a CodeMirror view.
 * Call this from React when segment data changes.
 */
export function updateSegmentDecorations(
  view: EditorView,
  segments: SegmentDecoration[]
): void {
  view.dispatch({
    effects: setSegmentDecorations.of(segments),
  });
}
