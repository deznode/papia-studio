"use client";

import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  /** Additional class names */
  className?: string;
}

/**
 * Theme toggle button for switching between light and dark mode.
 *
 * Uses the global ThemeContext for state management.
 * Displays Sun icon in dark mode, Moon icon in light mode.
 */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      onClick={toggleTheme}
      className={cn(
        "rounded-md border border-transparent p-1.5 text-foreground-faint transition-all hover:border-border hover:bg-background-tertiary hover:text-foreground",
        className
      )}
      title="Toggle Theme"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
