'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

interface RecordingTimerProps {
  /** Whether recording is active */
  isRecording: boolean;
  /** Additional class names */
  className?: string;
}

/**
 * Recording duration timer with Kriolu labels.
 *
 * Three-segment display:
 * - ORA (hours): 00
 * - MINUTU (minutes): 00
 * - SEGUNDU (seconds): 00
 *
 * Uses JetBrains Mono for digits.
 */
export function RecordingTimer({ isRecording, className }: RecordingTimerProps) {
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const startTimeRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (isRecording) {
      // Start timer
      startTimeRef.current = Date.now();
      setElapsedSeconds(0);

      const interval = setInterval(() => {
        if (startTimeRef.current) {
          const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
          setElapsedSeconds(elapsed);
        }
      }, 1000);

      return () => {
        clearInterval(interval);
      };
    } else {
      // Reset on stop
      startTimeRef.current = null;
    }
  }, [isRecording]);

  // Calculate hours, minutes, seconds
  const hours = Math.floor(elapsedSeconds / 3600);
  const minutes = Math.floor((elapsedSeconds % 3600) / 60);
  const seconds = elapsedSeconds % 60;

  // Format with leading zeros
  const formatNumber = (n: number) => n.toString().padStart(2, '0');

  return (
    <div
      className={cn('flex items-center gap-2', className)}
      role="timer"
      aria-label={`Recording time: ${hours} hours, ${minutes} minutes, ${seconds} seconds`}
    >
      {/* Hours */}
      <div className="flex flex-col items-center">
        <span className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted mb-1">
          ORA
        </span>
        <div className="bg-background-tertiary border border-border rounded-md px-3 py-1.5">
          <span className="font-mono text-lg font-bold text-foreground">
            {formatNumber(hours)}
          </span>
        </div>
      </div>

      <span className="text-foreground-faint font-bold mt-5">:</span>

      {/* Minutes */}
      <div className="flex flex-col items-center">
        <span className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted mb-1">
          MINUTU
        </span>
        <div className="bg-background-tertiary border border-border rounded-md px-3 py-1.5">
          <span className="font-mono text-lg font-bold text-foreground">
            {formatNumber(minutes)}
          </span>
        </div>
      </div>

      <span className="text-foreground-faint font-bold mt-5">:</span>

      {/* Seconds */}
      <div className="flex flex-col items-center">
        <span className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted mb-1">
          SEGUNDU
        </span>
        <div className="bg-background-tertiary border border-border rounded-md px-3 py-1.5">
          <span
            className={cn(
              'font-mono text-lg font-bold',
              isRecording ? 'text-destructive' : 'text-foreground'
            )}
          >
            {formatNumber(seconds)}
          </span>
        </div>
      </div>
    </div>
  );
}
