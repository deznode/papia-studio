'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SwitchProps {
  /** Whether the switch is on */
  checked: boolean;
  /** Callback when the switch is toggled */
  onChange: (checked: boolean) => void;
  /** Whether the switch is disabled */
  disabled?: boolean;
  /** ID for label association */
  id?: string;
  /** Additional class names for the switch container */
  className?: string;
  /** Aria label for accessibility (use when no visible label) */
  'aria-label'?: string;
}

/**
 * Toggle switch component following the design system.
 *
 * Features:
 * - Accessible: proper role="switch" and aria-checked
 * - Keyboard navigable: Space/Enter to toggle
 * - Styled with design system tokens
 * - Smooth transition animation
 */
export const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  ({ checked, onChange, disabled = false, id, className, 'aria-label': ariaLabel }, ref) => {
    function handleClick(): void {
      if (!disabled) {
        onChange(!checked);
      }
    }

    function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>): void {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleClick();
      }
    }

    return (
      <button
        ref={ref}
        type="button"
        role="switch"
        id={id}
        aria-checked={checked}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
          checked ? 'bg-primary' : 'bg-foreground/20',
          className
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition-transform duration-150',
            checked ? 'translate-x-5' : 'translate-x-0'
          )}
        />
      </button>
    );
  }
);

Switch.displayName = 'Switch';
