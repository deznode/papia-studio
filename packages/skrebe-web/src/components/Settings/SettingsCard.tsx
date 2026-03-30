"use client";

import {
  cloneElement,
  isValidElement,
  useId,
  type ReactNode,
  type ReactElement,
} from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface SettingsCardProps {
  title: string;
  children: ReactNode;
  className?: string;
}

export function SettingsCard({
  title,
  children,
  className,
}: SettingsCardProps): ReactNode {
  return (
    <section className={cn("space-y-1", className)}>
      <h2 className="mb-4 text-[11px] font-bold tracking-[0.15em] text-foreground-muted uppercase">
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
  children: ReactNode;
  className?: string;
}

export function SettingsRow({
  icon: Icon,
  label,
  description,
  children,
  className,
}: SettingsRowProps): ReactNode {
  const id = useId();

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 border-b border-border px-4 py-3 last:border-b-0",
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
          <label htmlFor={id} className="cursor-pointer text-sm font-medium">
            {label}
          </label>
          {description && (
            <p className="text-xs text-foreground-muted">{description}</p>
          )}
        </div>
      </div>
      <div className="shrink-0">
        {isValidElement(children)
          ? cloneElement(children as ReactElement<{ id?: string }>, { id })
          : children}
      </div>
    </div>
  );
}
