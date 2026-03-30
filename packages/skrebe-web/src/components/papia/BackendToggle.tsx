"use client";

import * as React from "react";
import { Server, Cloud, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { getBackendMode, setBackendMode, type BackendMode } from "@/lib/asr";

interface BackendToggleProps {
  /** Callback when mode changes */
  onModeChange?: (mode: BackendMode) => void;
  /** Additional class names */
  className?: string;
}

interface BackendOption {
  mode: BackendMode;
  label: string;
  Icon: LucideIcon;
}

const BACKEND_OPTIONS: BackendOption[] = [
  { mode: "local", label: "Local", Icon: Server },
  { mode: "cloud", label: "Cloud", Icon: Cloud },
];

/**
 * Segmented control to switch between Local and Cloud inference.
 *
 * Features:
 * - Pill-shaped toggle with icons
 * - Persists preference to localStorage
 * - Sliding indicator animation
 */
export function BackendToggle({
  onModeChange,
  className,
}: BackendToggleProps): React.JSX.Element {
  const [mode, setMode] = React.useState<BackendMode>("local");

  React.useEffect(() => {
    setMode(getBackendMode());
  }, []);

  function handleModeChange(newMode: BackendMode): void {
    setMode(newMode);
    setBackendMode(newMode);
    onModeChange?.(newMode);
  }

  return (
    <div
      className={cn(
        "relative flex rounded-lg border border-border bg-background-tertiary p-1",
        className
      )}
      role="radiogroup"
      aria-label="Backend selection"
    >
      {/* Sliding indicator */}
      <div
        className={cn(
          "absolute top-1 h-[calc(100%-8px)] w-[calc(50%-4px)] rounded-md bg-primary shadow-sm transition-all duration-150",
          mode === "local" ? "left-1" : "left-[calc(50%+2px)]"
        )}
        aria-hidden="true"
      />

      {BACKEND_OPTIONS.map(({ mode: optionMode, label, Icon }) => (
        <button
          key={optionMode}
          type="button"
          role="radio"
          aria-checked={mode === optionMode}
          onClick={() => handleModeChange(optionMode)}
          className={cn(
            "relative z-10 flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition-colors",
            mode === optionMode
              ? "text-primary-foreground"
              : "text-foreground-faint hover:text-foreground"
          )}
        >
          <Icon className="h-3.5 w-3.5" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
