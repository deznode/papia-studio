/**
 * Lint Decorations Extension for CodeMirror
 *
 * Provides inline highlighting for quality annotations (ALUPEC violations,
 * preservation issues, glossary warnings) and hover tooltips showing
 * annotation details.
 */

import { StateField, StateEffect, Prec } from "@codemirror/state";
import {
  Decoration,
  DecorationSet,
  EditorView,
  hoverTooltip,
  keymap,
} from "@codemirror/view";
import {
  getFullWordRange,
  type Annotation,
  type SuggestionCandidate,
} from "@papia/text-core";
import {
  createTooltipDOM,
  type TooltipLabels,
} from "../../components/AnnotationTooltip";

/**
 * StateEffect to update annotations in the editor
 */
export const setAnnotations = StateEffect.define<Annotation[]>();

/** Every class this module can emit. Keeps `MARKS` lookups total. */
export type LintClass =
  | "cm-lint-error"
  | "cm-lint-warning"
  | "cm-lint-info"
  | "cm-lint-word-error"
  | "cm-lint-word-warning";

/**
 * Severity → the two layers that render it.
 *
 * `underline` marks the exact characters at fault; `tint` marks the whole word
 * so a finding is findable at a glance. Splitting them is what lets a finding
 * read as "this word is wrong, and *here* is why" instead of putting a
 * one-character highlight under a diacritic nobody can see.
 *
 * `info` has no tint by design: it flags preserved content — URLs, numbers,
 * emails — where word expansion stops at `/` and `.` and would tint an
 * arbitrary fragment of a URL. Info keeps its dotted underline alone.
 *
 * One table rather than a pair of severity→class functions plus a lookup map:
 * `Severity` is a closed union, so adding a severity is a compile error here
 * instead of a missing case that only shows up as an undefined mark at runtime.
 */
const LAYERS: Record<
  Annotation["severity"],
  { underline: LintClass; tint?: LintClass }
> = {
  error: { underline: "cm-lint-error", tint: "cm-lint-word-error" },
  warning: { underline: "cm-lint-warning", tint: "cm-lint-word-warning" },
  info: { underline: "cm-lint-info" },
};

const MARKS: Record<LintClass, Decoration> = {
  "cm-lint-error": Decoration.mark({ class: "cm-lint-error" }),
  "cm-lint-warning": Decoration.mark({ class: "cm-lint-warning" }),
  "cm-lint-info": Decoration.mark({ class: "cm-lint-info" }),
  "cm-lint-word-error": Decoration.mark({ class: "cm-lint-word-error" }),
  "cm-lint-word-warning": Decoration.mark({ class: "cm-lint-word-warning" }),
};

/** A class applied over a document range. */
export interface LintRange {
  from: number;
  to: number;
  className: LintClass;
}

/**
 * Resolve annotations into the ranges to decorate, as plain data.
 *
 * Pure and exported so the two-layer behaviour is testable without mounting an
 * EditorView — `buildDecorations` below is the thin CodeMirror adapter.
 */
export function buildLintRanges(
  annotations: Annotation[],
  docText: string
): LintRange[] {
  const docLength = docText.length;

  const valid = annotations.filter((ann) => {
    if (ann.range.side !== "target") return false;
    if (ann.range.start < 0 || ann.range.end > docLength) return false;
    if (ann.range.start >= ann.range.end) return false;
    return true;
  });

  const ranges: LintRange[] = [];
  // Keyed by word span so two findings inside one word do not stack two
  // translucent backgrounds and render it darker than its neighbours.
  const tinted = new Map<string, LintRange>();

  for (const ann of valid) {
    const { underline, tint } = LAYERS[ann.severity];
    ranges.push({
      from: ann.range.start,
      to: ann.range.end,
      className: underline,
    });

    if (!tint) continue;

    const word = getFullWordRange(docText, ann.range.start, ann.range.end);
    const key = `${word.start}:${word.end}`;
    const existing = tinted.get(key);
    // An error and a warning in the same word: the error tint wins rather than
    // both painting.
    if (existing && existing.className === "cm-lint-word-error") continue;
    tinted.set(key, {
      from: word.start,
      to: word.end,
      className: tint,
    });
  }

  return [...ranges, ...tinted.values()].sort((a, b) => a.from - b.from);
}

/**
 * StateField that tracks lint decorations
 *
 * Updates decorations when:
 * - setAnnotations effect is dispatched
 * - Document changes (maps existing decorations to new positions)
 */
export const lintField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },

  update(decorations, transaction) {
    // Check for setAnnotations effect
    for (const effect of transaction.effects) {
      if (effect.is(setAnnotations)) {
        // Clearing is the common case on document switch. Skip it before
        // flattening the rope — word expansion is the only reason we need the
        // text at all, and there is nothing to expand.
        if (effect.value.length === 0) return Decoration.none;
        return buildDecorations(
          effect.value,
          transaction.state.doc.sliceString(0)
        );
      }
    }

    // Map existing decorations through document changes
    if (transaction.docChanged) {
      return decorations.map(transaction.changes);
    }

    return decorations;
  },

  provide: (field) => EditorView.decorations.from(field),
});

/**
 * StateField that stores annotations for position-based lookup
 *
 * Used by hoverTooltip to find annotation at cursor position.
 * Stores the raw Annotation array (filtered to target-side only).
 */
export const annotationsField = StateField.define<Annotation[]>({
  create() {
    return [];
  },

  update(annotations, transaction) {
    // Check for setAnnotations effect
    for (const effect of transaction.effects) {
      if (effect.is(setAnnotations)) {
        // Filter to target-side annotations only
        return effect.value.filter((ann) => ann.range.side === "target");
      }
    }

    // On document change, clear annotations (they'll be recalculated)
    // This prevents stale position data after edits
    if (transaction.docChanged) {
      return [];
    }

    return annotations;
  },
});

/**
 * Apply a candidate replacement for an annotation in the editor.
 *
 * Validates the range is within bounds and that the text has not changed
 * since the annotation was created (stale check). Returns true if the
 * replacement was applied, false otherwise.
 */
export function applyCandidateInEditor(
  view: EditorView,
  annotation: Annotation,
  replacementText: string
): boolean {
  const { start, end } = annotation.range;

  if (start < 0 || end > view.state.doc.length || start >= end) {
    return false;
  }

  const currentText = view.state.doc.sliceString(start, end);
  if (annotation.data?.found && currentText !== annotation.data.found) {
    return false;
  }

  view.dispatch({
    changes: { from: start, to: end, insert: replacementText },
  });

  return true;
}

/**
 * Bridge object connecting React suggestion state to CodeMirror vanilla DOM tooltips.
 *
 * Methods are no-ops by default. The useSuggestions hook overwrites them via useEffect
 * on every state change, enabling the tooltip DOM to call into React-managed state.
 */
export const suggestionBridge = {
  getCandidates: (_annotationId: string): SuggestionCandidate[] => [],
  requestAISuggestions: (_annotationId: string): Promise<void> =>
    Promise.resolve(),
  isLoading: (_annotationId: string): boolean => false,
  hasFetchedAI: (_annotationId: string): boolean => false,
  applyCandidate: (
    _annotation: Annotation,
    _candidate: SuggestionCandidate
  ): void => {},
  applyPrimaryFix: (_annotation: Annotation): void => {},
  addToWordList: (_word: string): void => {},
  /**
   * Tooltip copy, resolved from the catalog by `useLintTooltipLabels`.
   *
   * The defaults are the catalog key paths, which is what next-intl itself
   * renders for a missing message: visibly wrong if the page never wires this,
   * rather than silently English on a Kriolu page.
   */
  labels: {
    suggestion: "issues.tooltipSuggestion",
    applyFix: "issues.tooltipApplyFix",
    addToDictionary: "issues.addToDictionary",
    alternatives: "issues.tooltipAlternatives",
    loadingSuggestions: "issues.loadingSuggestions",
    getAiAlternatives: "issues.tooltipGetAiAlternatives",
    apply: "issues.apply",
    sources: {
      tm: "issues.sources.tm",
      alupec: "issues.sources.alupec",
      glossary: "issues.sources.glossary",
      ai: "issues.sources.ai",
    },
  } as TooltipLabels,
};

/**
 * Find annotation at a given document position
 */
function findAnnotationAtPosition(
  annotations: Annotation[],
  pos: number
): Annotation | null {
  // Find annotation where start <= pos < end
  return (
    annotations.find((ann) => ann.range.start <= pos && pos < ann.range.end) ??
    null
  );
}

/**
 * Hover tooltip extension for lint annotations
 *
 * Shows annotation details when hovering over decorated text.
 * Auto-dismisses when user starts typing (handled by CodeMirror's
 * built-in tooltip behavior - tooltips close on document changes).
 *
 * Phase 5 (T028): Now includes "Apply fix" button that applies the fix.
 */
export const lintTooltip = hoverTooltip(
  (view, pos) => {
    const annotations = view.state.field(annotationsField);
    const annotation = findAnnotationAtPosition(annotations, pos);

    if (!annotation) {
      return null;
    }

    return {
      pos: annotation.range.start,
      end: annotation.range.end,
      above: true,
      create: () => {
        const dom = document.createElement("div");
        dom.className = "cm-tooltip cm-lint-tooltip";

        // Create onApplyFix callback for this annotation (Phase 5: T028)
        // Only provide callback if annotation has an expected fix value
        const onApplyFix = annotation.data?.expected
          ? () => suggestionBridge.applyPrimaryFix(annotation)
          : undefined;

        dom.appendChild(
          createTooltipDOM(annotation, suggestionBridge.labels, onApplyFix)
        );
        return { dom };
      },
    };
  },
  {
    // Delay before showing tooltip (ms)
    hoverTime: 300,
    // Hide when mouse leaves the range
    hideOnChange: true,
  }
);

/**
 * Build decoration set from annotations
 */
function buildDecorations(
  annotations: Annotation[],
  docText: string
): DecorationSet {
  // `Decoration.set(_, true)` rather than `RangeSetBuilder`: the word tint and
  // the underline overlap by design, and the builder requires non-overlapping
  // ranges added in strict order.
  return Decoration.set(
    buildLintRanges(annotations, docText).map((r) =>
      MARKS[r.className].range(r.from, r.to)
    ),
    true
  );
}

/**
 * Update annotations in an EditorView
 *
 * Call this from React when annotations change.
 */
export function updateAnnotations(
  view: EditorView,
  annotations: Annotation[]
): void {
  view.dispatch({
    effects: setAnnotations.of(annotations),
  });
}

/**
 * Clear all annotations from an EditorView
 */
export function clearAnnotations(view: EditorView): void {
  view.dispatch({
    effects: setAnnotations.of([]),
  });
}

/**
 * Keymap extension for lint fix shortcut (Phase 5: T029)
 *
 * Cmd/Ctrl+. applies the fix for the annotation at the cursor position.
 * This follows VS Code's "Quick Fix" convention.
 */
export const lintKeymap = Prec.high(
  keymap.of([
    {
      key: "Mod-.",
      run: (view) => {
        // Get cursor position
        const pos = view.state.selection.main.head;

        // Find annotation at cursor
        const annotations = view.state.field(annotationsField);
        const annotation = findAnnotationAtPosition(annotations, pos);

        // Apply fix if available
        if (annotation?.data?.expected) {
          suggestionBridge.applyPrimaryFix(annotation);
          return true;
        }

        // Let other handlers try
        return false;
      },
    },
  ])
);
