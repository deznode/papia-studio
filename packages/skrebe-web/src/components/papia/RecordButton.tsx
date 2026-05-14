"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import type { RecordingState } from "@/lib/asr";
import { SonuMark } from "@/components/icons/SonuMark";
import { SonuLive } from "@/components/icons/SonuLive";

interface RecordButtonProps {
  state: RecordingState;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  "aria-describedby"?: string;
}

/**
 * Live-Sonu recording button. Maps the 6-state RecordingState to 3 visual
 * states (idle / recording / processing). The mark is the indicator is the
 * button — no separate waveform row, no internal label.
 */
export function RecordButton({
  state,
  onClick,
  disabled = false,
  className,
  ...rest
}: RecordButtonProps) {
  const isRecording = state === "recording";
  const isProcessing = state === "starting" || state === "processing";
  const isInteractive =
    state === "initial" ||
    state === "recording" ||
    state === "complete" ||
    state === "error";

  const ariaLabel = isRecording
    ? "Stop recording"
    : state === "starting"
      ? "Connecting to microphone"
      : state === "processing"
        ? "Transcribing audio"
        : state === "complete"
          ? "Record again"
          : "Start recording";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !isInteractive}
      aria-label={ariaLabel}
      aria-pressed={isRecording}
      aria-busy={isProcessing}
      data-state={state}
      className={cn(
        "relative inline-flex items-center justify-center rounded-2xl p-3 text-primary",
        "bg-transparent transition-colors duration-150",
        "hover:bg-background-tertiary",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
        "disabled:cursor-wait disabled:opacity-90",
        className
      )}
      {...rest}
    >
      {isRecording ? (
        <SonuLive size={130} />
      ) : (
        <SonuMark size={130} variant="outline" />
      )}
      {isProcessing && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 animate-spin rounded-full border-2 border-primary-muted border-t-primary"
        />
      )}
    </button>
  );
}
