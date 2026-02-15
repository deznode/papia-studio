'use client';

import { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { createEditorExtensions } from '@/lib/editor/extensions';
import { updateAnnotations } from '@/lib/editor/lint-decorations';
import { updateSegmentDecorations, type SegmentDecoration } from '@/lib/editor/segment-decorations';
import type { Annotation } from '@papia/text-core';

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
    className = '',
    placeholder,
    linting = false,
    annotations,
    segments = false,
    segmentData,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);

  // Keep onChange ref up to date
  onChangeRef.current = onChange;

  // Expose EditorView via ref
  useImperativeHandle(ref, () => ({
    getView: () => viewRef.current,
  }));

  // Create editor on mount
  useEffect(() => {
    if (!containerRef.current) return;

    const extensions = [
      ...createEditorExtensions({ readOnly, linting, segments }),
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
  }, [readOnly, linting, segments]); // Recreate if readOnly, linting, or segments changes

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

  return (
    <div
      ref={containerRef}
      className={`h-full overflow-hidden ${className}`}
    />
  );
});
