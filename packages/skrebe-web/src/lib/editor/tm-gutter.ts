import {
  StateField,
  StateEffect,
  RangeSet,
  RangeSetBuilder,
  MapMode,
} from "@codemirror/state";
import { extensionLabels } from "./extension-labels";
import { EditorView, GutterMarker, gutter } from "@codemirror/view";
import type { TMBand } from "@papia/text-core";

/**
 * Decoration data passed from React for a single TM-matched paragraph.
 *
 * `start`/`end` are character offsets into the target document. The marker
 * is rendered on the line containing `start`. `matchedSource` and
 * `matchedTarget` are optional and power the hover tooltip; when omitted
 * the marker has no `title` attribute.
 */
export interface TMGutterDecoration {
  start: number;
  end: number;
  band: TMBand;
  matchedSource?: string;
  matchedTarget?: string;
  /**
   * True iff the source paragraph this decoration anchors on had at least
   * one TM-matched sentence AND at least one unmatched (LLM-translated)
   * sentence (Wave 4 `TMTranslationResult.segmentPartial`). Fully-TM and
   * fully-LLM paragraphs are both `false` — the latter never reaches the
   * gutter at all since its `band` is `null` upstream.
   */
  partial?: boolean;
}

/** StateEffect to update TM gutter decorations. */
export const setTMGutterDecorations =
  StateEffect.define<TMGutterDecoration[]>();

/**
 * Map a TM band to its CSS class set. `cm-tm-marker` is shared base; the
 * second class drives the band-specific colour token.
 */
function bandToClass(band: TMBand): string {
  switch (band) {
    case "100%":
      return "cm-tm-marker cm-tm-exact";
    case "95-99%":
    case "85-94%":
      return "cm-tm-marker cm-tm-high-fuzzy";
    case "75-84%":
      return "cm-tm-marker cm-tm-low-fuzzy";
  }
}

/**
 * Build the gutter marker's hover tooltip, appending `(partial)` when the
 * decoration covers a paragraph with mixed TM/LLM sentence coverage. The
 * match line itself is band + quoted user text, with no words of its own;
 * only the partial suffix is copy (`translationMemory.gutterPartial`).
 */
function buildTooltip(d: TMGutterDecoration): string | undefined {
  const partial = extensionLabels.current.tmPartial;
  if (!d.matchedSource && !d.matchedTarget) {
    return d.partial ? partial : undefined;
  }
  const src = truncate(d.matchedSource ?? "");
  const tgt = truncate(d.matchedTarget ?? "");
  const base = `[${d.band}] "${src}" → "${tgt}"`;
  return d.partial ? `${base} ${partial}` : base;
}

function truncate(s: string, max = 80): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

class TMBandMarker extends GutterMarker {
  constructor(
    readonly band: TMBand,
    readonly tooltip: string | undefined,
    readonly partial: boolean = false
  ) {
    super();
  }

  override eq(other: GutterMarker): boolean {
    return (
      other instanceof TMBandMarker &&
      other.band === this.band &&
      other.tooltip === this.tooltip &&
      other.partial === this.partial
    );
  }

  override toDOM(): Node {
    const el = document.createElement("span");
    el.className =
      bandToClass(this.band) + (this.partial ? " cm-tm-partial" : "");
    if (this.tooltip) el.title = this.tooltip;
    return el;
  }
}

/**
 * Build a sorted, deduplicated `RangeSet<GutterMarker>` from decoration data.
 *
 * Multiple decorations on the same line collapse to a single marker (first
 * wins after stable sort). Decorations whose `start` is out of doc bounds
 * are skipped defensively.
 */
function buildMarkers(
  decos: TMGutterDecoration[],
  doc: { length: number; lineAt(pos: number): { from: number } }
): RangeSet<GutterMarker> {
  if (doc.length === 0 || decos.length === 0) return RangeSet.empty;

  const positions: { pos: number; marker: GutterMarker }[] = [];
  for (const d of decos) {
    if (d.start < 0 || d.start >= doc.length) continue;
    const line = doc.lineAt(d.start);
    positions.push({
      pos: line.from,
      marker: new TMBandMarker(d.band, buildTooltip(d), d.partial ?? false),
    });
  }

  positions.sort((a, b) => a.pos - b.pos);

  const seen = new Set<number>();
  const unique = positions.filter((p) => {
    if (seen.has(p.pos)) return false;
    seen.add(p.pos);
    return true;
  });

  const builder = new RangeSetBuilder<GutterMarker>();
  for (const p of unique) builder.add(p.pos, p.pos, p.marker);
  return builder.finish();
}

interface TMGutterState {
  markers: RangeSet<GutterMarker>;
  decorations: TMGutterDecoration[];
}

const EMPTY_STATE: TMGutterState = {
  markers: RangeSet.empty,
  decorations: [],
};

/**
 * Remap raw decoration char offsets through a transaction's change set.
 *
 * The marker only renders on the line containing `start` (see `buildMarkers`),
 * so dropping a decoration is gated on `start` being inside a deleted range
 * (`MapMode.TrackDel` returns `null`). `end` is mapped with `MapMode.Simple`
 * — clamps to the nearest surviving offset and never returns `null` — so a
 * partial deletion at the trailing boundary (e.g., the user deletes a trailing
 * newline) does not orphan the marker.
 */
function remapDecorations(
  decorations: TMGutterDecoration[],
  tr: {
    changes: {
      mapPos(pos: number, assoc: number, mode: MapMode): number | null;
    };
  }
): TMGutterDecoration[] {
  const remapped: TMGutterDecoration[] = [];
  for (const d of decorations) {
    const newStart = tr.changes.mapPos(d.start, -1, MapMode.TrackDel);
    if (newStart === null) continue;
    const newEnd = tr.changes.mapPos(d.end, 1, MapMode.Simple) ?? newStart;
    remapped.push({ ...d, start: newStart, end: newEnd });
  }
  return remapped;
}

/**
 * StateField holding the current TM gutter markers and the underlying
 * decoration data they were built from.
 *
 * Rebuilds when `setTMGutterDecorations` is dispatched. On document edits,
 * remaps decoration char offsets through `transaction.changes` (drops only
 * when the `start` position is inside a deleted range) and rebuilds the
 * marker `RangeSet` against the new document.
 *
 * The `provide` callback wires a `gutter()` extension that reads from this
 * field, so consumers only need to add `tmGutterField` to their extension list.
 */
export const tmGutterField = StateField.define<TMGutterState>({
  create() {
    return EMPTY_STATE;
  },

  update(state, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setTMGutterDecorations)) {
        const decorations = effect.value;
        return {
          decorations,
          markers: buildMarkers(decorations, tr.state.doc),
        };
      }
    }
    if (tr.docChanged) {
      const decorations = remapDecorations(state.decorations, tr);
      return {
        decorations,
        markers: buildMarkers(decorations, tr.state.doc),
      };
    }
    return state;
  },

  provide: (field) =>
    gutter({
      class: "cm-tm-gutter",
      markers: (view) => view.state.field(field).markers,
    }),
});

/**
 * Dispatch new TM gutter decorations to a CodeMirror view.
 * Call from React when `tmGutterData` changes.
 */
export function updateTMGutterDecorations(
  view: EditorView,
  decorations: TMGutterDecoration[]
): void {
  view.dispatch({
    effects: setTMGutterDecorations.of(decorations),
  });
}
