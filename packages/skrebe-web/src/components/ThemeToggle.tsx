"use client";

import { useTranslations } from "next-intl";

import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  /** Additional class names */
  className?: string;
  /**
   * Icon stroke width. The marketing header's bordered square wants the
   * handoff's 1.8; the app sidebar keeps lucide's default 2.
   */
  strokeWidth?: number;
}

/**
 * Theme toggle button for switching between light and dark mode.
 *
 * Uses the global ThemeContext for state management.
 * Displays Sun icon in dark mode, Moon icon in light mode.
 *
 * The accessible name doubles as the tooltip — one string, so what a screen
 * reader announces and what a pointer user sees can never disagree (FR-003).
 */
export function ThemeToggle({ className, strokeWidth }: ThemeToggleProps) {
  const t = useTranslations("theme");
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const label = isDark ? t("toLight") : t("toDark");

  return (
    <button
      onClick={toggleTheme}
      className={cn(
        "inline-flex items-center justify-center rounded-md border border-transparent p-1.5 text-foreground-faint transition-all hover:border-border hover:bg-background-tertiary hover:text-foreground",
        className
      )}
      title={label}
      aria-label={label}
    >
      {isDark ? (
        <Sun className="h-4 w-4" strokeWidth={strokeWidth} aria-hidden="true" />
      ) : (
        <Moon
          className="h-4 w-4"
          strokeWidth={strokeWidth}
          aria-hidden="true"
        />
      )}
    </button>
  );
}
