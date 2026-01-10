'use client';

import { useState, useRef, useCallback } from 'react';
import type { DocumentBundle } from '@papia-asr/text-core';
import { Editor } from './Editor';

interface SplitViewProps {
  bundle: DocumentBundle;
  onTargetChange: (text: string) => void;
}

export function SplitView({ bundle, onTargetChange }: SplitViewProps) {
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
            <span className="text-[11px] font-bold uppercase tracking-wider text-foreground-muted">Source</span>
            <span className="text-[11px] uppercase tracking-wider text-foreground-faint bg-background-tertiary px-1.5 py-0.5 rounded">
              {bundle.meta.sourceLanguage || 'EN'}
            </span>
          </div>
        </div>
        <div className="flex-1 overflow-hidden relative group">
          {bundle.source.text ? (
            <Editor
              value={bundle.source.text}
              readOnly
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
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-foreground-muted">Target</span>
            <span className="text-[11px] uppercase tracking-wider text-primary bg-primary-muted px-1.5 py-0.5 rounded">
              {bundle.meta.targetLanguage || 'KEA'}
            </span>
          </div>
        </div>
        <div className="flex-1 overflow-hidden">
          <Editor
            value={bundle.target.text}
            onChange={onTargetChange}
          />
        </div>
      </div>
    </div>
  );
}
