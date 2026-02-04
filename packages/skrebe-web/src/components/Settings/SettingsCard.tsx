'use client';

import * as React from 'react';
import type { LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

interface SettingsCardProps {
  title: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Card container for a settings section.
 */
export function SettingsCard({ title, children, className }: SettingsCardProps): React.ReactNode {
  return (
    <section className={cn('space-y-1', className)}>
      <h2 className="mb-4 text-[11px] font-bold uppercase tracking-[0.15em] text-foreground-muted">
        {title}
      </h2>
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {children}
      </div>
    </section>
  );
}

interface SettingsRowProps {
  icon?: LucideIcon;
  label: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Individual setting row within a SettingsCard.
 */
export function SettingsRow({
  icon: Icon,
  label,
  description,
  children,
  className,
}: SettingsRowProps): React.ReactNode {
  const id = React.useId();

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-4 border-b border-border px-4 py-3 last:border-b-0',
        className
      )}
    >
      <div className="flex items-center gap-3">
        {Icon && (
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-background-secondary">
            <Icon className="h-4 w-4 text-foreground-muted" />
          </div>
        )}
        <div className="space-y-0.5">
          <label htmlFor={id} className="text-sm font-medium cursor-pointer">
            {label}
          </label>
          {description && (
            <p className="text-xs text-foreground-muted">{description}</p>
          )}
        </div>
      </div>
      <div className="shrink-0">
        {React.isValidElement(children)
          ? React.cloneElement(children as React.ReactElement<{ id?: string }>, { id })
          : children}
      </div>
    </div>
  );
}
