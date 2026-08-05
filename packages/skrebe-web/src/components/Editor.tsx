"use client";

import {
  useEffect,
  useRef,
  useImperativeHandle,
  forwardRef,
  useMemo,
} from "react";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { createEditorExtensions } from "@/lib/editor/extensions";
import { updateAnnotations } from "@/lib/editor/lint-decorations";
import {
  updateSegmentDecorations,
  type SegmentDecoration,
} from "@/lib/editor/segment-decorations";
import {
  updateTMGutterDecorations,
  type TMGutterDecoration,
} from "@/lib/editor/tm-gutter";
import {
  updateGlossaryTerms,
  updateTargetCoverage,
} from "@/lib/editor/glossary-decorations";
import { buildGlossarySource } from "@/lib/editor/glossary-completion";
import { computeCoveredSources, setsEqual } from "@/lib/editor/glossary-gaps";
import type { Annotation, GlossaryEntry } from "@papia/text-core";

interface EditorProps {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  className?: string;
  /**
   * BCP-47 language of the text being edited (spec 065 FR-004 / WCAG 3.1.2 AA).
   * `"kea"` — ISO 639-3 Kabuverdianu — for Kriolu panes, `"en"` for an English
   * source pane. Set on the container, which CodeMirror's contenteditable is a
   * descendant of, so the announced pronunciation follows without touching the
   * editor's internals. Omit for chrome that stays in the document language.
   */
  lang?: string;
  /** Enable lint decorations */
  linting?: boolean;
  /** Annotations to display (requires linting=true) */
  annotations?: Annotation[];
  /** Enable segment approval decorations */
  segments?: boolean;
  /** Segment decoration data (requires segments=true) */
  segmentData?: SegmentDecoration[];
  /** Enable glossary term highlighting */
  glossaryHighlighting?: boolean;
  /** Glossary entries for highlighting (requires glossaryHighlighting=true) */
  glossaryEntries?: GlossaryEntry[];
  /** Enable glossary autocomplete in target editor */
  glossaryAutoComplete?: boolean;
  /** Target text for gap detection (source editor only) */
  targetText?: string;
  /** Enable TM match gutter (target editor only) */
  tmGutter?: boolean;
  /** TM gutter decoration data (requires tmGutter=true) */
  tmGutterData?: TMGutterDecoration[];
  /**
   * Invoked on Cmd/Ctrl+Shift+K with the trimmed selection (or empty string).
   * Wired into a high-precedence keymap so it overrides CodeMirror's default
   * `deleteLine` for this chord.
   */
  onAddToGlossary?: (selection: string) => void;
  /**
   * Enable spec-050 proofread inline overlay (gutter ✦ + Tab idiom + stale
   * detector). Mount once on the target editor when the document is in
   * monolingual mode.
   */
  proofreadOverlay?: boolean;
  /** Enable the KG Alternatives popover keymap (target editor only). */
  alternatives?: boolean;
  /**
   * Stale callback for the proofread paragraph-hash detector. Reads the
   * latest React-side `proofread.markOutdated` via a ref so toggling the
   * proposal set doesn't remount the editor.
   */
  onProofreadStale?: (paragraphId: string) => void;
  /**
   * Spec 050 refactor / W4 — opt the target editor into the manuscript
   * surface (Inter 17px, 1.72 leading, 36×40 content padding, no gutter
   * chrome). Toggling this prop re-creates the underlying EditorView since
   * the theme + lineNumbers swap is structural, not a runtime reconfigure.
   */
  monolingual?: boolean;
  /**
   * Spec 050 refactor / W4 — user-controlled line-number gutter in
   * monolingual mode (default off). Bilingual mode ignores this prop; the
   * gutter stays on there to keep the code-editor look.
   */
  lineNumbers?: boolean;
  /**
   * Spec 050 refactor / W7 §9 — IDE / raw-source editor surface. Only
   * meaningful when `monolingual === true`. Flipping this re-creates the
   * underlying EditorView since the theme + lineNumbers + proofread
   * extension set is structural, not a runtime reconfigure.
   */
  sourceView?: boolean;
  /**
   * PR #123 fix #3 — fires with a monotonically increasing integer every
   * time the underlying `EditorView` is (re-)constructed. The page-level
   * effects that dispatch CM6 effects via `targetEditorRef.current?.getView()`
   * must thread this epoch into their dep arrays so they re-fire and
   * reattach bridge/anchors/proposals after a remount (sourceView toggle,
   * monolingual flip, lineNumbers toggle). Without it the new view starts
   * with no bridge wired and the proofread loop silently dies.
   */
  onViewEpochChange?: (epoch: number) => void;
  /**
   * Spec 057 (G7) — fires with the primary selection head offset whenever the
   * selection changes (and on doc edits). Used by the Translation Memory panel
   * to follow the cursor; wired only while that panel is visible so caret
   * movement doesn't re-render the editor host otherwise.
   */
  onSelectionChange?: (offset: number) => void;
}

/**
 * Ref handle exposed by the Editor component
 */
export interface EditorHandle {
  /** Get the underlying CodeMirror EditorView */
  getView: () => EditorView | null;
}

export const Editor = forwardRef<EditorHandle, EditorProps>(function Editor(
  {
    value,
    onChange,
    readOnly = false,
    className = "",
    lang,
    linting = false,
    annotations,
    segments = false,
    segmentData,
    glossaryHighlighting = false,
    glossaryEntries,
    glossaryAutoComplete = false,
    targetText,
    tmGutter = false,
    tmGutterData,
    onAddToGlossary,
    proofreadOverlay = false,
    alternatives = false,
    onProofreadStale,
    monolingual = false,
    lineNumbers = false,
    sourceView = false,
    onViewEpochChange,
    onSelectionChange,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const viewEpochRef = useRef(0);
  const onChangeRef = useRef(onChange);
  const onAddToGlossaryRef = useRef(onAddToGlossary);
  const onProofreadStaleRef = useRef(onProofreadStale);
  const onViewEpochChangeRef = useRef(onViewEpochChange);
  const onSelectionChangeRef = useRef(onSelectionChange);
  const prevCoverageRef = useRef<Set<string>>(new Set());

  const glossaryTermsRef = useRef<GlossaryEntry[]>(glossaryEntries ?? []);

  // Mirror latest props onto refs so the once-per-mount editor extensions
  // (and the autocomplete CompletionSource) always read current values.
  // Done in an effect rather than during render to satisfy `react-hooks/refs`.
  useEffect(() => {
    onChangeRef.current = onChange;
    onAddToGlossaryRef.current = onAddToGlossary;
    onProofreadStaleRef.current = onProofreadStale;
    onViewEpochChangeRef.current = onViewEpochChange;
    onSelectionChangeRef.current = onSelectionChange;
    glossaryTermsRef.current = glossaryEntries ?? [];
  });
  const glossarySource = useMemo(
    () =>
      glossaryAutoComplete
        ? buildGlossarySource(() => glossaryTermsRef.current)
        : undefined,
    [glossaryAutoComplete]
  );

  // Stable handler that reads the latest callback via the ref, so the editor
  // extension (which is created once at mount) always invokes the current prop.
  const enableAddToGlossary = !!onAddToGlossary;
  const stableOnAddToGlossary = useMemo(
    () =>
      enableAddToGlossary
        ? (selection: string) => onAddToGlossaryRef.current?.(selection)
        : undefined,
    [enableAddToGlossary]
  );

  // Same ref-closure pattern for the proofread stale callback so the React
  // side can update its markOutdated handler without forcing an editor
  // remount.
  const stableOnProofreadStale = useMemo(
    () =>
      proofreadOverlay
        ? (id: string) => onProofreadStaleRef.current?.(id)
        : undefined,
    [proofreadOverlay]
  );

  // Expose EditorView via ref
  useImperativeHandle(ref, () => ({
    getView: () => viewRef.current,
  }));

  // Create editor on mount
  useEffect(() => {
    if (!containerRef.current) return;

    const extensions = [
      ...createEditorExtensions({
        readOnly,
        linting,
        segments,
        glossaryHighlighting,
        glossarySource,
        tmGutter,
        onAddToGlossary: stableOnAddToGlossary,
        proofreadOverlay,
        alternatives,
        onProofreadStale: stableOnProofreadStale,
        monolingual,
        lineNumbers,
        sourceView,
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged && onChangeRef.current) {
          onChangeRef.current(update.state.doc.toString());
        }
        if (
          (update.selectionSet || update.docChanged) &&
          onSelectionChangeRef.current
        ) {
          onSelectionChangeRef.current(update.state.selection.main.head);
        }
      }),
    ];

    const state = EditorState.create({
      doc: value,
      extensions,
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });

    viewRef.current = view;

    // PR #123 fix #3 — bump the view epoch so the page's effects that need
    // to re-attach (bridge / paragraph anchors / active proposals /
    // proposal-effect dispatcher) can observe the remount via dep arrays.
    // Notifying via a ref-captured callback keeps the prop reactive without
    // re-triggering this effect (which would be a remount loop).
    viewEpochRef.current += 1;
    onViewEpochChangeRef.current?.(viewEpochRef.current);

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // `value` is intentionally omitted: it seeds the editor at mount and is
    // synced separately in the next effect. Including it would re-create the
    // editor on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    readOnly,
    linting,
    segments,
    glossaryHighlighting,
    glossarySource,
    tmGutter,
    stableOnAddToGlossary,
    proofreadOverlay,
    alternatives,
    stableOnProofreadStale,
    // Structural extension swaps — flipping any of these re-creates the view
    // so the new theme + (optional) lineNumbers gutter + (W7 §9) source-view
    // surface take effect cleanly. Refactor-plan §2.W4.2 explicitly calls
    // for view re-creation on monolingual/lineNumbers; W7 adds sourceView.
    monolingual,
    lineNumbers,
    sourceView,
  ]);

  // Sync value from props when it changes externally
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    const currentDoc = view.state.doc.toString();
    if (currentDoc !== value) {
      view.dispatch({
        changes: {
          from: 0,
          to: currentDoc.length,
          insert: value,
        },
      });
    }
  }, [value]);

  // Update annotations when they change
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !linting) return;

    updateAnnotations(view, annotations ?? []);
  }, [annotations, linting]);

  // Update segment decorations when they change
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !segments) return;

    updateSegmentDecorations(view, segmentData ?? []);
  }, [segmentData, segments]);

  // Update TM gutter decorations when they change
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !tmGutter) return;

    updateTMGutterDecorations(view, tmGutterData ?? []);
  }, [tmGutterData, tmGutter]);

  // Update glossary term highlights when they change
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !glossaryHighlighting) return;

    updateGlossaryTerms(view, glossaryEntries ?? []);
  }, [glossaryEntries, glossaryHighlighting]);

  // Update target coverage for gap detection (source editor only)
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !glossaryHighlighting || targetText === undefined) return;

    const entries = glossaryEntries ?? [];
    const newCoverage = computeCoveredSources(entries, targetText);

    if (!setsEqual(prevCoverageRef.current, newCoverage)) {
      prevCoverageRef.current = newCoverage;
      updateTargetCoverage(view, newCoverage);
    }
  }, [targetText, glossaryEntries, glossaryHighlighting]);

  return (
    <div
      ref={containerRef}
      lang={lang}
      className={`h-full overflow-hidden ${className}`}
    />
  );
});
