'use client';

import * as React from 'react';
import { Server, Cloud } from 'lucide-react';

import { cn } from '@/lib/utils';
import { getBackendMode, setBackendMode, type BackendMode } from '@/lib/asr';

interface BackendToggleProps {
  /** Callback when mode changes */
  onModeChange?: (mode: BackendMode) => void;
  /** Additional class names */
  className?: string;
}

/**
 * Segmented control to switch between Local and Cloud inference.
 *
 * Features:
 * - Pill-shaped toggle with icons
 * - Persists preference to localStorage
 * - Sliding indicator animation
 */
export function BackendToggle({ onModeChange, className }: BackendToggleProps) {
  const [mode, setMode] = React.useState<BackendMode>('local');

  // Load saved preference on mount
  React.useEffect(() => {
    setMode(getBackendMode());
  }, []);

  const handleModeChange = (newMode: BackendMode) => {
    setMode(newMode);
    setBackendMode(newMode);
    onModeChange?.(newMode);
  };

  return (
    <div
      className={cn(
        'relative flex p-1 bg-background-tertiary rounded-lg border border-border',
        className
      )}
      role="radiogroup"
      aria-label="Backend selection"
    >
      {/* Sliding indicator */}
      <div
        className={cn(
          'absolute top-1 h-[calc(100%-8px)] w-[calc(50%-4px)] bg-primary rounded-md transition-all duration-150 shadow-sm',
          mode === 'local' ? 'left-1' : 'left-[calc(50%+2px)]'
        )}
        aria-hidden="true"
      />

      {/* Local option */}
      <button
        type="button"
        role="radio"
        aria-checked={mode === 'local'}
        onClick={() => handleModeChange('local')}
        className={cn(
          'relative z-10 flex flex-1 items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-bold transition-colors',
          mode === 'local' ? 'text-primary-foreground' : 'text-foreground-faint hover:text-foreground'
        )}
      >
        <Server className="h-3.5 w-3.5" />
        <span>Local</span>
      </button>

      {/* Cloud option */}
      <button
        type="button"
        role="radio"
        aria-checked={mode === 'cloud'}
        onClick={() => handleModeChange('cloud')}
        className={cn(
          'relative z-10 flex flex-1 items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-bold transition-colors',
          mode === 'cloud' ? 'text-primary-foreground' : 'text-foreground-faint hover:text-foreground'
        )}
      >
        <Cloud className="h-3.5 w-3.5" />
        <span>Cloud</span>
      </button>
    </div>
  );
}
