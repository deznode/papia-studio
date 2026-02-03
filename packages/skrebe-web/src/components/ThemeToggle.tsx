'use client';

import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/lib/utils';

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
  const isDark = theme === 'dark';

  return (
    <button
      onClick={toggleTheme}
      className={cn(
        'p-1.5 hover:bg-background-tertiary rounded-md text-foreground-faint hover:text-foreground transition-all border border-transparent hover:border-border',
        className
      )}
      title="Toggle Theme"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? (
        <Sun className="w-4 h-4" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4" aria-hidden="true" />
      )}
    </button>
  );
}
