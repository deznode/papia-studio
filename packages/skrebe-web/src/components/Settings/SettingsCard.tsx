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

/** Setting group: uppercase eyebrow + bordered card with shadow-sm. */
export function SettingsCard({
  title,
  children,
  className,
}: SettingsCardProps): ReactNode {
  return (
    <section className={cn("mb-7", className)}>
      <h2 className="mb-3 text-xs font-semibold tracking-[0.2em] text-foreground-faint uppercase">
        {title}
      </h2>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        {children}
      </div>
    </section>
  );
}

interface SettingsRowProps {
  icon?: LucideIcon;
  label: string;
  description?: string;
  /** The right-aligned control (Switch, Segmented, Select, Badge, link…). */
  control?: ReactNode;
  /** Legacy alias for `control`; prefer `control`. */
  children?: ReactNode;
  /** Full-width block rendered below the row, indented to align with the title. */
  extra?: ReactNode;
  /**
   * On mobile, drop the control to a full-width row below the title line
   * (handoff R1/R2). Use for Select/Segmented/Slider/full-width buttons.
   * Inline controls (Switch, link, Badge) keep the default `false`.
   */
  stackOnMobile?: boolean;
  className?: string;
}

export function SettingsRow({
  icon: Icon,
  label,
  description,
  control,
  children,
  extra,
  stackOnMobile = false,
  className,
}: SettingsRowProps): ReactNode {
  const id = useId();
  const node = control ?? children;
  const controlWithId = isValidElement(node)
    ? cloneElement(node as ReactElement<{ id?: string }>, { id })
    : node;

  return (
    <div className={cn("border-b border-border last:border-b-0", className)}>
      <div
        className={cn(
          "flex gap-[18px] px-5 py-4",
          stackOnMobile
            ? "flex-col sm:flex-row sm:items-center sm:justify-between"
            : "items-center justify-between"
        )}
      >
        <div className="flex items-start gap-3">
          {Icon && (
            <div className="flex w-[26px] shrink-0 justify-center pt-0.5">
              <Icon className="h-5 w-5 text-foreground-muted" />
            </div>
          )}
          <div className="space-y-0.5">
            <label
              htmlFor={id}
              className="block text-[15px] font-semibold text-foreground"
            >
              {label}
            </label>
            {description && (
              <p className="text-[13px] leading-[1.45] text-foreground-muted">
                {description}
              </p>
            )}
          </div>
        </div>
        <div
          className={cn(
            "shrink-0",
            stackOnMobile && Icon && "pl-[37px] sm:pl-0",
            stackOnMobile && !Icon && "pl-0"
          )}
        >
          {controlWithId}
        </div>
      </div>
      {extra && <div className="px-5 pb-4 pl-[60px]">{extra}</div>}
    </div>
  );
}
