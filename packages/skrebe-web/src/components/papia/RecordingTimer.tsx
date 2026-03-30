"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

interface RecordingTimerProps {
  /** Whether recording is active */
  isRecording: boolean;
  /** Additional class names */
  className?: string;
}

interface TimerSegmentProps {
  label: string;
  value: string;
  highlight?: boolean;
}

/**
 * Individual timer segment with label and value display.
 */
function TimerSegment({
  label,
  value,
  highlight = false,
}: TimerSegmentProps): React.JSX.Element {
  return (
    <div className="flex flex-col items-center">
      <span className="mb-1 text-[10px] font-bold tracking-[0.15em] text-foreground-faint uppercase">
        {label}
      </span>
      <div className="rounded-md border border-border bg-background-tertiary px-3 py-1.5">
        <span
          className={cn(
            "font-mono text-lg font-bold",
            highlight ? "text-destructive" : "text-foreground"
          )}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

/**
 * Recording duration timer.
 *
 * Three-segment display: HR (hours), MIN (minutes), SEC (seconds).
 * Uses JetBrains Mono for digits.
 */
export function RecordingTimer({
  isRecording,
  className,
}: RecordingTimerProps): React.JSX.Element {
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const startTimeRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (isRecording) {
      startTimeRef.current = Date.now();
      setElapsedSeconds(0);

      const interval = setInterval(() => {
        if (startTimeRef.current) {
          const elapsed = Math.floor(
            (Date.now() - startTimeRef.current) / 1000
          );
          setElapsedSeconds(elapsed);
        }
      }, 1000);

      return () => clearInterval(interval);
    }
    startTimeRef.current = null;
  }, [isRecording]);

  const hours = Math.floor(elapsedSeconds / 3600);
  const minutes = Math.floor((elapsedSeconds % 3600) / 60);
  const seconds = elapsedSeconds % 60;

  const format = (n: number): string => n.toString().padStart(2, "0");

  return (
    <div
      className={cn("flex items-center gap-2", className)}
      role="timer"
      aria-label={`Recording time: ${hours} hours, ${minutes} minutes, ${seconds} seconds`}
    >
      <TimerSegment label="HR" value={format(hours)} />
      <span className="mt-5 font-bold text-foreground-faint">:</span>
      <TimerSegment label="MIN" value={format(minutes)} />
      <span className="mt-5 font-bold text-foreground-faint">:</span>
      <TimerSegment
        label="SEC"
        value={format(seconds)}
        highlight={isRecording}
      />
    </div>
  );
}
