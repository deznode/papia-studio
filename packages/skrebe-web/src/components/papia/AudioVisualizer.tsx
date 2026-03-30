"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

interface AudioVisualizerProps {
  /** Normalized frequency values (0-1) for each bar */
  frequencyData: number[];
  /** Whether currently recording */
  isRecording: boolean;
  /** Additional class names */
  className?: string;
}

/**
 * Audio frequency visualizer with animated bars.
 *
 * Displays 12-16 vertical bars that respond to audio frequency:
 * - Idle: Gray bars (bg-border-muted), uniform height
 * - Recording: Blue bars (bg-primary), height varies with amplitude
 *
 * Respects `prefers-reduced-motion` by showing static bars.
 */
export function AudioVisualizer({
  frequencyData,
  isRecording,
  className,
}: AudioVisualizerProps) {
  // Ensure we have data
  const bars = frequencyData.length > 0 ? frequencyData : Array(16).fill(0);

  return (
    <div
      className={cn("flex h-20 items-end justify-center gap-1 px-4", className)}
      role="img"
      aria-label={
        isRecording
          ? "Audio visualizer showing recording levels"
          : "Audio visualizer idle"
      }
    >
      {bars.map((value, index) => {
        // Min height 20%, max 100%
        const heightPercent = isRecording
          ? Math.max(20, Math.min(100, value * 100))
          : 25; // Idle state: uniform 25% height

        return (
          <div
            key={index}
            className={cn(
              "w-2 rounded-full transition-all",
              // Use motion-safe for transitions
              "motion-safe:duration-100",
              // Reduce motion: no height animation
              "motion-reduce:transition-none",
              // Colors based on state
              isRecording ? "bg-primary" : "bg-border-muted"
            )}
            style={{
              height: `${heightPercent}%`,
            }}
          />
        );
      })}
    </div>
  );
}
