'use client';

import { useState, useRef, useCallback, type RefObject } from 'react';
import type { DocumentBundle, Annotation, GlossaryEntry } from '@papia/text-core';
import { Editor, type EditorHandle } from './Editor';
import type { SegmentDecoration } from '@/lib/editor/segment-decorations';
import { useIsMobile } from '@/hooks/useIsMobile';

interface SplitViewProps {
  bundle: DocumentBundle;
  onSourceChange?: (text: string) => void;
  onTargetChange: (text: string) => void;
  targetHeaderActions?: React.ReactNode;
  targetEmptyAction?: React.ReactNode;
  hasTargetText?: boolean;
  variant?: 'Sotavento' | 'Barlavento';
  annotations?: Annotation[];
  sourceEditorRef?: RefObject<EditorHandle | null>;
  targetEditorRef?: RefObject<EditorHandle | null>;
  segmentData?: SegmentDecoration[];
  /** Glossary entries for source editor term highlighting */
  glossaryEntries?: GlossaryEntry[];
}

const MIN_PANE_PCT = 20;
const MAX_PANE_PCT = 80;

function clampPosition(value: number): number {
  return Math.max(MIN_PANE_PCT, Math.min(MAX_PANE_PCT, value));
}

function TabBar({ activeTab, onTabChange }: { activeTab: 'source' | 'target'; onTabChange: (tab: 'source' | 'target') => void }) {
  return (
    <div className="flex items-center border-b border-border bg-background shrink-0">
      <button
        onClick={() => onTabChange('source')}
        className={`flex-1 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
          activeTab === 'source'
            ? 'text-foreground border-b-2 border-primary bg-background-secondary'
            : 'text-foreground-faint hover:text-foreground-muted'
        }`}
      >
        Source
      </button>
      <button
        onClick={() => onTabChange('target')}
        className={`flex-1 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
          activeTab === 'target'
            ? 'text-primary border-b-2 border-primary'
            : 'text-foreground-faint hover:text-foreground-muted'
        }`}
      >
        Kriolu
      </button>
    </div>
  );
}

export function SplitView({ bundle, onSourceChange, onTargetChange, targetHeaderActions, targetEmptyAction, hasTargetText, variant, annotations, sourceEditorRef, targetEditorRef, segmentData, glossaryEntries }: SplitViewProps) {
  const [dividerPosition, setDividerPosition] = useState(50);
  const [activeTab, setActiveTab] = useState<'source' | 'target'>('target');
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const isMobile = useIsMobile();

  const adjustPosition = useCallback((delta: number) => {
    setDividerPosition(prev => clampPosition(prev + delta));
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    isDragging.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      if (!isDragging.current || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const newPosition = ((moveEvent.clientX - rect.left) / rect.width) * 100;

      setDividerPosition(clampPosition(newPosition));
    };

    const handlePointerUp = () => {
      isDragging.current = false;
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerup', handlePointerUp);
    };

    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2;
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
        setDividerPosition(MIN_PANE_PCT);
        break;
      case 'End':
        e.preventDefault();
        setDividerPosition(MAX_PANE_PCT);
        break;
    }
  };

  // Mobile: tabbed layout
  if (isMobile) {
    return (
      <div className="flex-1 flex flex-col overflow-hidden">
        <TabBar activeTab={activeTab} onTabChange={setActiveTab} />

        {/* Translate button strip for mobile — only when target has content (re-translate) */}
        {activeTab === 'target' && targetHeaderActions && hasTargetText && (
          <div className="flex items-center justify-end px-3 py-1.5 border-b border-border bg-background shrink-0">
            {targetHeaderActions}
          </div>
        )}

        <div className="flex-1 relative overflow-hidden">
          {/* Source pane — hidden when target tab active */}
          <div className={`absolute inset-0 flex flex-col ${activeTab === 'source' ? '' : 'hidden'}`}>
            <div className="flex-1 overflow-hidden relative group bg-background-secondary">
              <Editor
                ref={sourceEditorRef}
                value={bundle.source.text}
                onChange={onSourceChange}
                readOnly={!onSourceChange}
                glossaryHighlighting={!!glossaryEntries?.length}
                glossaryEntries={glossaryEntries}
                targetText={bundle.target.text}
              />
              {!bundle.source.text && (
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-8 text-center">
                  <svg className="w-8 h-8 text-foreground-faint/50 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  <p className="text-sm font-medium text-foreground-faint">Paste or type your English source text</p>
                </div>
              )}
            </div>
          </div>

          {/* Target pane — hidden when source tab active */}
          <div className={`absolute inset-0 flex flex-col ${activeTab === 'target' ? '' : 'hidden'}`}>
            <div className="flex-1 overflow-hidden relative">
              <Editor
                ref={targetEditorRef}
                value={bundle.target.text}
                onChange={onTargetChange}
                linting={true}
                annotations={annotations}
                segments={true}
                segmentData={segmentData}
                glossaryAutoComplete={!!glossaryEntries?.length}
                glossaryEntries={glossaryEntries}
              />
              {!hasTargetText && targetEmptyAction && (
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10 px-6">
                  <div className="pointer-events-auto">
                    {targetEmptyAction}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Desktop: side-by-side split view
  return (
    <div ref={containerRef} className="flex-1 flex overflow-hidden">
      {/* Source Pane (Read-only) */}
      <div
        style={{ width: `${dividerPosition}%` }}
        className="flex flex-col min-w-0 bg-background-secondary border-r border-border"
      >
        <div className="h-9 px-4 border-b border-border bg-background-secondary flex items-center justify-between shrink-0 gap-2">
          <div className="flex items-center gap-2 min-w-0 overflow-hidden">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-foreground-faint whitespace-nowrap">Source Content</span>
            <span className="px-1.5 py-0.5 rounded bg-background border border-border text-foreground-faint text-[9px] font-bold shrink-0">
              EN/PT
            </span>
          </div>
          <span className="text-[9px] text-foreground-faint font-mono font-bold tracking-widest shrink-0 whitespace-nowrap">
            READ_ONLY_REF
          </span>
        </div>
        <div className="flex-1 overflow-hidden relative group">
          <Editor
            ref={sourceEditorRef}
            value={bundle.source.text}
            onChange={onSourceChange}
            readOnly={!onSourceChange}
            glossaryHighlighting={!!glossaryEntries?.length}
            glossaryEntries={glossaryEntries}
            targetText={bundle.target.text}
          />
          {!bundle.source.text && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-8 text-center">
              <svg className="w-8 h-8 text-foreground-faint/50 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              <p className="text-sm font-medium text-foreground-faint">Paste or type your English source text</p>
              <p className="text-xs text-foreground-faint/70 mt-1">This pane holds the original text for translation</p>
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
        aria-valuemin={MIN_PANE_PCT}
        aria-valuemax={MAX_PANE_PCT}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onKeyDown={handleKeyDown}
        style={{ touchAction: 'none' }}
        className="w-1 hover:w-1.5 -ml-0.5 z-10 hover:ml-[-2px] bg-transparent hover:bg-primary/50 active:bg-primary cursor-col-resize transition-all flex-shrink-0 focus:outline-none focus:bg-primary"
      />

      {/* Target Pane (Editable) */}
      <div
        style={{ width: `${100 - dividerPosition}%` }}
        className="flex flex-col min-w-0 bg-background"
      >
        <div className="h-9 px-4 border-b border-border bg-background flex items-center justify-between shrink-0 gap-2">
          <div className="flex items-center gap-3 min-w-0 overflow-hidden">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary whitespace-nowrap">Kriolu Translation</span>
            <div className="h-3 w-px bg-border shrink-0"></div>
            <span className="px-1.5 py-0.5 rounded-md bg-primary/5 text-primary text-[9px] font-black border border-primary/10 tracking-wider shrink-0">
              {variant?.toUpperCase() || 'SOTAVENTO'}
            </span>
          </div>
          <div className="shrink-0">{targetHeaderActions}</div>
        </div>
        <div className="flex-1 overflow-hidden relative">
          <Editor
            ref={targetEditorRef}
            value={bundle.target.text}
            onChange={onTargetChange}
            linting={true}
            annotations={annotations}
            segments={true}
            segmentData={segmentData}
            glossaryAutoComplete={!!glossaryEntries?.length}
            glossaryEntries={glossaryEntries}
          />
          {!hasTargetText && targetEmptyAction && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10 px-6">
              <div className="pointer-events-auto">
                {targetEmptyAction}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
