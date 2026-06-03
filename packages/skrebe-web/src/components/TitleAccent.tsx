"use client";

import type { ReactNode } from "react";
import { useTheme } from "@/context/ThemeContext";
import { FlagBar } from "@/components/FlagBar";

/**
 * Title underline accent — shows CV Flag Bar for brand themes,
 * falls back to a simple blue underline for Classic.
 */
export function TitleAccent(): ReactNode {
  const { brandTheme } = useTheme();

  if (brandTheme === "classic") {
    return (
      <div className="absolute -bottom-1 left-0 h-1 w-[88px] rounded-full bg-primary" />
    );
  }

  return (
    <FlagBar className="absolute -bottom-1.5 left-0 h-1.5 w-full overflow-hidden rounded-full" />
  );
}
