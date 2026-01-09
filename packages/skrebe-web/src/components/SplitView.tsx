'use client';

import { useState, useRef } from 'react';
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

  return (
    <div ref={containerRef} className="flex-1 flex overflow-hidden">
      {/* Source Pane (Read-only) */}
      <div
        style={{ width: `${dividerPosition}%` }}
        className="flex flex-col min-w-0"
      >
        <div className="px-4 py-2 border-b bg-gray-50 font-medium text-sm text-gray-700 flex items-center gap-2">
          <span>Source</span>
          <span className="text-gray-400 text-xs uppercase">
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
            <div className="h-full flex items-center justify-center text-gray-400 text-center px-8">
              No source text yet.<br />
              Use Translate to generate from English.
            </div>
          )}
        </div>
      </div>

      {/* Resizable Divider */}
      <div
        onMouseDown={handleMouseDown}
        className="w-1 bg-gray-200 hover:bg-blue-500 cursor-col-resize transition-colors flex-shrink-0"
      />

      {/* Target Pane (Editable) */}
      <div
        style={{ width: `${100 - dividerPosition}%` }}
        className="flex flex-col min-w-0"
      >
        <div className="px-4 py-2 border-b bg-gray-50 font-medium text-sm text-gray-700 flex items-center gap-2">
          <span>Target</span>
          <span className="text-gray-400 text-xs uppercase">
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
