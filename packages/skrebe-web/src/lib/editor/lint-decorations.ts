/**
 * Lint Decorations Extension for CodeMirror
 *
 * Provides inline highlighting for quality annotations (ALUPEC violations,
 * preservation issues, glossary warnings) and hover tooltips showing
 * annotation details.
 */

import { StateField, StateEffect, RangeSetBuilder, Prec } from '@codemirror/state';
import { Decoration, DecorationSet, EditorView, hoverTooltip, keymap } from '@codemirror/view';
import type { Annotation, SuggestionCandidate } from '@papia/text-core';
import { createTooltipDOM } from '../../components/AnnotationTooltip';

/**
 * StateEffect to update annotations in the editor
 */
export const setAnnotations = StateEffect.define<Annotation[]>();

/**
 * Decoration marks by severity level
 */
const errorMark = Decoration.mark({ class: 'cm-lint-error' });
const warningMark = Decoration.mark({ class: 'cm-lint-warning' });
const infoMark = Decoration.mark({ class: 'cm-lint-info' });

/**
 * Get the appropriate decoration mark for an annotation
 */
function getMarkForSeverity(severity: Annotation['severity']): Decoration {
  switch (severity) {
    case 'error':
      return errorMark;
    case 'warning':
      return warningMark;
    case 'info':
      return infoMark;
    default:
      return infoMark;
  }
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
        return buildDecorations(effect.value, transaction.state.doc.length);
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
        return effect.value.filter((ann) => ann.range.side === 'target');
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
 * Apply a fix for an annotation in the editor (Phase 5: T027)
 *
 * Replaces the text at the annotation's range with the expected value.
 * Returns true if the fix was applied, false otherwise.
 */
export function applyFixInEditor(
  view: EditorView,
  annotation: Annotation
): boolean {
  // Must have expected value to apply fix
  if (!annotation.data?.expected) {
    return false;
  }

  const { start, end } = annotation.range;

  // Validate range is within document bounds
  if (start < 0 || end > view.state.doc.length || start >= end) {
    return false;
  }

  const currentText = view.state.doc.sliceString(start, end);

  // Verify text hasn't changed since annotation was created
  // This prevents applying stale fixes after user edits
  if (annotation.data.found && currentText !== annotation.data.found) {
    return false;
  }

  view.dispatch({
    changes: {
      from: start,
      to: end,
      insert: annotation.data.expected,
    },
  });

  return true;
}

/**
 * Apply a candidate replacement for an annotation in the editor
 *
 * Like applyFixInEditor but accepts arbitrary replacement text (not just data.expected).
 * Returns true if the replacement was applied, false otherwise.
 */
export function applyCandidateInEditor(
  view: EditorView,
  annotation: Annotation,
  replacementText: string
): boolean {
  const { start, end } = annotation.range;

  // Validate range is within document bounds
  if (start < 0 || end > view.state.doc.length || start >= end) {
    return false;
  }

  const currentText = view.state.doc.sliceString(start, end);

  // Detect stale annotation (text changed since check ran)
  if (annotation.data?.found && currentText !== annotation.data.found) {
    return false;
  }

  view.dispatch({
    changes: {
      from: start,
      to: end,
      insert: replacementText,
    },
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
  requestAISuggestions: (_annotationId: string): Promise<void> => Promise.resolve(),
  isLoading: (_annotationId: string): boolean => false,
  hasFetchedAI: (_annotationId: string): boolean => false,
  applyCandidate: (_annotation: Annotation, _replacementText: string): void => {},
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
    annotations.find(
      (ann) => ann.range.start <= pos && pos < ann.range.end
    ) ?? null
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
        const dom = document.createElement('div');
        dom.className = 'cm-tooltip cm-lint-tooltip';

        // Create onApplyFix callback for this annotation (Phase 5: T028)
        // Only provide callback if annotation has an expected fix value
        const onApplyFix = annotation.data?.expected
          ? () => applyFixInEditor(view, annotation)
          : undefined;

        dom.appendChild(createTooltipDOM(annotation, onApplyFix));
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
function buildDecorations(annotations: Annotation[], docLength: number): DecorationSet {
  // Filter to target-side annotations only and validate ranges
  const validAnnotations = annotations
    .filter((ann) => {
      // Only process target-side annotations
      if (ann.range.side !== 'target') return false;

      // Validate range is within document bounds
      if (ann.range.start < 0 || ann.range.end > docLength) return false;
      if (ann.range.start >= ann.range.end) return false;

      return true;
    })
    // Sort by start position (required for RangeSetBuilder)
    .sort((a, b) => a.range.start - b.range.start);

  // Build decoration set
  const builder = new RangeSetBuilder<Decoration>();

  for (const ann of validAnnotations) {
    const mark = getMarkForSeverity(ann.severity);
    builder.add(ann.range.start, ann.range.end, mark);
  }

  return builder.finish();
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
      key: 'Mod-.',
      run: (view) => {
        // Get cursor position
        const pos = view.state.selection.main.head;

        // Find annotation at cursor
        const annotations = view.state.field(annotationsField);
        const annotation = findAnnotationAtPosition(annotations, pos);

        // Apply fix if available
        if (annotation?.data?.expected) {
          return applyFixInEditor(view, annotation);
        }

        // Let other handlers try
        return false;
      },
    },
  ])
);
