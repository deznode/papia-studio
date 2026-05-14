"use client";

import * as React from "react";
import { Loader2, AlertTriangle } from "lucide-react";

import { cn } from "@/lib/utils";
import type { RecordingState } from "@/lib/asr";
import { SonuMark } from "@/components/icons/SonuMark";
import { SonuLive } from "@/components/icons/SonuLive";

interface RecordButtonProps {
  state: RecordingState;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}

/**
 * 6-state recording button following Stitch design spec.
 *
 * States:
 * - initial: Mic icon, "Start recording", primary color
 * - starting: Spinner, "Connecting...", muted color
 * - recording: Stop icon (square), "Stop recording", destructive color, pulse animation
 * - processing: Spinner, "Transcribing...", muted color
 * - complete: Mic icon, "Record again", primary color
 * - error: Warning icon, "Try again", warning color
 */
export function RecordButton({
  state,
  onClick,
  disabled = false,
  className,
}: RecordButtonProps) {
  const config: Record<
    RecordingState,
    {
      icon: React.ReactNode;
      label: string;
      ariaLabel: string;
      colorClass: string;
    }
  > = {
    initial: {
      icon: <SonuMark variant="outline" size={36} />,
      label: "Start recording",
      ariaLabel: "Start recording",
      colorClass: "bg-primary text-primary-foreground hover:bg-primary-hover",
    },
    starting: {
      icon: <Loader2 className="h-8 w-8 animate-spin" />,
      label: "Connecting...",
      ariaLabel: "Connecting to microphone",
      colorClass: "bg-muted text-muted-foreground cursor-wait",
    },
    recording: {
      icon: <SonuLive size={36} />,
      label: "Stop recording",
      ariaLabel: "Stop recording",
      colorClass:
        "bg-destructive text-destructive-foreground hover:bg-destructive/90",
    },
    processing: {
      icon: <Loader2 className="h-8 w-8 animate-spin" />,
      label: "Transcribing...",
      ariaLabel: "Transcribing audio",
      colorClass: "bg-muted text-muted-foreground cursor-wait",
    },
    complete: {
      icon: <SonuMark variant="outline" size={36} />,
      label: "Record again",
      ariaLabel: "Record again",
      colorClass: "bg-primary text-primary-foreground hover:bg-primary-hover",
    },
    error: {
      icon: <AlertTriangle className="h-8 w-8" />,
      label: "Try again",
      ariaLabel: "Try again",
      colorClass: "bg-warning text-warning-foreground hover:bg-warning/90",
    },
  };

  const { icon, label, ariaLabel, colorClass } = config[state];
  const isInteractive =
    state === "initial" ||
    state === "recording" ||
    state === "complete" ||
    state === "error";

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      {/* Button wrapper with decorative ring */}
      <div className="relative">
        <button
          type="button"
          onClick={onClick}
          disabled={disabled || !isInteractive}
          aria-label={ariaLabel}
          aria-pressed={state === "recording"}
          aria-busy={state === "starting" || state === "processing"}
          data-state={state}
          className={cn(
            // Base styles - 80x80px circular button
            "h-20 w-20 rounded-full",
            "flex items-center justify-center",
            "transition-all duration-200",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
            "disabled:pointer-events-none disabled:opacity-50",
            "shadow-lg",
            // State colors
            colorClass,
            // Pulse animation for recording state
            state === "recording" && "animate-recording-pulse"
          )}
        >
          {icon}
        </button>
        {/* Decorative outer ring - visible during recording */}
        {state === "recording" && (
          <div
            className="pointer-events-none absolute inset-0 scale-125 rounded-full border-4 border-destructive/20"
            aria-hidden="true"
          />
        )}
      </div>
      <span
        className={cn(
          "text-sm font-medium text-foreground-muted",
          state === "recording" && "text-destructive"
        )}
      >
        {label}
      </span>
    </div>
  );
}
