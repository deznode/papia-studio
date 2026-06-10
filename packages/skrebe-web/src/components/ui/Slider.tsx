"use client";

import type { ChangeEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SliderProps {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  ariaLabel: string;
  /** Appended to the numeric readout, e.g. "%". */
  suffix?: string;
  className?: string;
}

/**
 * Styled range slider (handoff "Slider" spec): 6px track, `--primary` fill via
 * `accent-primary`, numeric value shown beside it in tabular figures. We keep
 * the native `<input type="range">` for accessibility and rely on `accent-color`
 * for the fill/knob tint (cross-browser, theme-tracking).
 */
export function Slider({
  value,
  min,
  max,
  step,
  onChange,
  ariaLabel,
  suffix = "",
  className,
}: SliderProps): ReactNode {
  const handleChange = (e: ChangeEvent<HTMLInputElement>): void => {
    onChange(Number(e.target.value));
  };

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={handleChange}
        aria-label={ariaLabel}
        className="h-1.5 w-28 cursor-pointer appearance-none rounded-full bg-background-tertiary accent-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      />
      <span className="min-w-[3ch] text-right text-sm text-foreground-muted tabular-nums">
        {value}
        {suffix}
      </span>
    </div>
  );
}
