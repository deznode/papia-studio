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
        className="flex flex-col min-w-0 bg-background-secondary"
      >
        <div className="px-4 py-2 border-b border-border bg-background-secondary font-medium text-sm flex items-center gap-2">
          <span className="text-xs uppercase tracking-wider text-foreground-muted">Source</span>
          <span className="text-xs uppercase tracking-wider text-foreground-faint">
            {bundle.meta.sourceLanguage || 'en'}
          </span>
        </div>
        <div className="flex-1 overflow-hidden">
          {bundle.source.text ? (
            <Editor
              value={bundle.source.text}
              readOnly
            />
          ) : (
            <div className="h-full flex items-center justify-center text-foreground-faint text-center px-8">
              No source text yet.<br />
              Use Translate to generate from English.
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
        className="w-1 bg-border hover:bg-primary cursor-col-resize transition-colors flex-shrink-0 focus:outline-none focus:bg-primary"
      />

      {/* Target Pane (Editable) */}
      <div
        style={{ width: `${100 - dividerPosition}%` }}
        className="flex flex-col min-w-0 bg-background"
      >
        <div className="px-4 py-2 border-b border-border bg-background font-medium text-sm flex items-center gap-2">
          <span className="text-xs uppercase tracking-wider text-foreground-muted">Target</span>
          <span className="text-xs uppercase tracking-wider text-foreground-faint">
            {bundle.meta.targetLanguage || 'kea'}
          </span>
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
