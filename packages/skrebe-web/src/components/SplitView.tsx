'use client';

import { useState, useRef, useCallback, type RefObject } from 'react';
import type { DocumentBundle, Annotation } from '@papia/text-core';
import { Editor, type EditorHandle } from './Editor';
import type { SegmentDecoration } from '@/lib/editor/segment-decorations';

interface SplitViewProps {
  bundle: DocumentBundle;
  onSourceChange?: (text: string) => void;
  onTargetChange: (text: string) => void;
  targetHeaderActions?: React.ReactNode;
  variant?: 'Sotavento' | 'Barlavento';
  /** Annotations to display on target editor */
  annotations?: Annotation[];
  /** Ref to the target editor for external access (e.g., scroll to position) */
  targetEditorRef?: RefObject<EditorHandle | null>;
  /** Segment decoration data for approval status indicators on target editor */
  segmentData?: SegmentDecoration[];
}

export function SplitView({ bundle, onSourceChange, onTargetChange, targetHeaderActions, variant, annotations, targetEditorRef, segmentData }: SplitViewProps) {
  const [dividerPosition, setDividerPosition] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);

  const adjustPosition = useCallback((delta: number) => {
    setDividerPosition(prev => Math.max(20, Math.min(80, prev + delta)));
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = true;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isDragging.current || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const newPosition = ((moveEvent.clientX - rect.left) / rect.width) * 100;

      // Constrain between 20% and 80%
      setDividerPosition(Math.max(20, Math.min(80, newPosition)));
    };

    const handleMouseUp = () => {
      isDragging.current = false;
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2; // Larger steps with Shift
    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        adjustPosition(-step);
        break;
      case 'ArrowRight':
        e.preventDefault();
        adjustPosition(step);
        break;
      case 'Home':
        e.preventDefault();
        setDividerPosition(20);
        break;
      case 'End':
        e.preventDefault();
        setDividerPosition(80);
        break;
    }
  };

  return (
    <div ref={containerRef} className="flex-1 flex overflow-hidden">
      {/* Source Pane (Read-only) */}
      <div
        style={{ width: `${dividerPosition}%` }}
        className="flex flex-col min-w-0 bg-background-secondary border-r border-border"
      >
        <div className="h-9 px-4 border-b border-border bg-background-secondary flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-foreground-faint">Source Content</span>
            <span className="px-1.5 py-0.5 rounded bg-background border border-border text-foreground-faint text-[9px] font-bold">
              EN/PT
            </span>
          </div>
          <span className="text-[9px] text-foreground-faint font-mono font-bold tracking-widest">
            READ_ONLY_REF
          </span>
        </div>
        <div className="flex-1 overflow-hidden relative group">
          {bundle.source.text || onSourceChange ? (
            <Editor
              value={bundle.source.text}
              onChange={onSourceChange}
              readOnly={!onSourceChange}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-foreground-faint text-sm italic px-8 text-center bg-background-secondary/50">
              Paste or type your English source text here
            </div>
          )}
        </div>
      </div>

      {/* Resizable Divider */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize source and target panes"
        aria-valuenow={Math.round(dividerPosition)}
        aria-valuemin={20}
        aria-valuemax={80}
        tabIndex={0}
        onMouseDown={handleMouseDown}
        onKeyDown={handleKeyDown}
        className="w-1 hover:w-1.5 -ml-0.5 z-10 hover:ml-[-2px] bg-transparent hover:bg-primary/50 active:bg-primary cursor-col-resize transition-all flex-shrink-0 focus:outline-none focus:bg-primary"
      />

      {/* Target Pane (Editable) */}
      <div
        style={{ width: `${100 - dividerPosition}%` }}
        className="flex flex-col min-w-0 bg-background"
      >
        <div className="h-9 px-4 border-b border-border bg-background flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Kriolu Translation</span>
            <div className="h-3 w-px bg-border"></div>
            <span className="px-1.5 py-0.5 rounded-md bg-primary/5 text-primary text-[9px] font-black border border-primary/10 tracking-wider">
              {variant?.toUpperCase() || 'SOTAVENTO'}
            </span>
          </div>
          {targetHeaderActions}
        </div>
        <div className="flex-1 overflow-hidden">
          <Editor
            ref={targetEditorRef}
            value={bundle.target.text}
            onChange={onTargetChange}
            linting={true}
            annotations={annotations}
            segments={true}
            segmentData={segmentData}
          />
        </div>
      </div>
    </div>
  );
}
