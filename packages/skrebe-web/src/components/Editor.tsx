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
  placeholder?: string;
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
    placeholder,
    linting = false,
    annotations,
    segments = false,
    segmentData,
    glossaryHighlighting = false,
    glossaryEntries,
    glossaryAutoComplete = false,
    targetText,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const prevCoverageRef = useRef<Set<string>>(new Set());

  // Keep onChange ref up to date
  onChangeRef.current = onChange;

  // Ref-closure for glossary autocomplete: stable source identity, dynamic data
  const glossaryTermsRef = useRef<GlossaryEntry[]>(glossaryEntries ?? []);
  glossaryTermsRef.current = glossaryEntries ?? [];
  const glossarySource = useMemo(
    () =>
      glossaryAutoComplete
        ? buildGlossarySource(() => glossaryTermsRef.current)
        : undefined,
    [glossaryAutoComplete]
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
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged && onChangeRef.current) {
          onChangeRef.current(update.state.doc.toString());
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

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [readOnly, linting, segments, glossaryHighlighting, glossarySource]); // Recreate if config changes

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
    <div ref={containerRef} className={`h-full overflow-hidden ${className}`} />
  );
});
