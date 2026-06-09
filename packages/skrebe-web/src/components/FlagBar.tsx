"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/context/ThemeContext";

/**
 * CV Flag Bar — decorative strip using Cabo Verde flag color proportions.
 * Blue(4) : Gold(1) : Red(1)
 *
 * The red is hardcoded per brand spec: accent-red is for flag bar ONLY,
 * never for functional UI elements.
 */
export function FlagBar({ className }: { className?: string }): ReactNode {
  return (
    <div className={cn("flex h-1", className)} aria-hidden="true">
      <div
        className="flex-[4]"
        style={{ background: "var(--flag-blue, #2B4ACB)" }}
      />
      <div className="flex-1" style={{ background: "var(--accent)" }} />
      <div className="flex-1" style={{ background: "oklch(0.55 0.2 25)" }} />
    </div>
  );
}

/**
 * Fixed footer variant — only visible in Kabuverdianu brand theme.
 */
export function FlagBarFooter(): ReactNode {
  const { brandTheme } = useTheme();

  if (brandTheme !== "kabuverdianu") return null;

  return <FlagBar className="fixed right-0 bottom-0 left-0 z-50" />;
}
