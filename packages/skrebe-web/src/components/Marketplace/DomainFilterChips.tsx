/**
 * DomainFilterChips — multi-select chips for filtering presets by `domain`
 * (and a parallel exported component for `dialect`). spec-043 T-12, FR-004.
 *
 * Layout:
 *   - desktop: chips wrap; selected chips are visually distinct via active style
 *   - mobile:  horizontally-scrollable single row (no wrap); selected chips
 *              sort to the left so active filters stay visible without
 *              horizontal scrolling
 *
 * Both layouts share the same chip render — the difference is the container.
 */

"use client";

import { useMemo, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FilterChipsProps {
  label: string;
  options: readonly string[];
  selected: readonly string[];
  onChange: (next: string[]) => void;
  /** Renders the chip strip as a single horizontally-scrolling row. */
  isMobile: boolean;
  /** Optional label-formatter for display (e.g. dialect Title Case). */
  formatOption?: (value: string) => string;
}

function FilterChips({
  label,
  options,
  selected,
  onChange,
  isMobile,
  formatOption,
}: FilterChipsProps): ReactNode {
  // On mobile, sort selected chips to the front so active filters stay
  // visible without horizontal scrolling.
  const orderedOptions = useMemo(() => {
    if (!isMobile) return options;
    const selectedSet = new Set(selected);
    const head = options.filter((o) => selectedSet.has(o));
    const tail = options.filter((o) => !selectedSet.has(o));
    return [...head, ...tail];
  }, [options, selected, isMobile]);

  const toggle = (value: string): void => {
    const set = new Set(selected);
    if (set.has(value)) set.delete(value);
    else set.add(value);
    onChange(Array.from(set));
  };

  if (options.length === 0) return null;

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "flex items-center gap-1.5",
        isMobile
          ? "snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden"
          : "flex-wrap"
      )}
    >
      {orderedOptions.map((option) => {
        const isSelected = selected.includes(option);
        return (
          <button
            key={option}
            type="button"
            role="checkbox"
            aria-checked={isSelected}
            aria-label={`${label}: ${formatOption?.(option) ?? option}`}
            onClick={() => toggle(option)}
            className={cn(
              "shrink-0 snap-start rounded-full border px-3 py-1 text-[11px] font-medium transition-colors",
              isSelected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background-secondary text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
            )}
          >
            {formatOption?.(option) ?? option}
          </button>
        );
      })}
    </div>
  );
}

interface DomainFilterChipsProps {
  domains: readonly string[];
  selected: readonly string[];
  onChange: (next: string[]) => void;
  isMobile: boolean;
}

export function DomainFilterChips(props: DomainFilterChipsProps): ReactNode {
  return <FilterChips label="Domain" {...props} options={props.domains} />;
}

interface DialectFilterChipsProps {
  dialects: readonly string[];
  selected: readonly string[];
  onChange: (next: string[]) => void;
  isMobile: boolean;
}

function formatDialect(d: string): string {
  return d
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

export function DialectFilterChips(props: DialectFilterChipsProps): ReactNode {
  return (
    <FilterChips
      label="Dialect"
      options={props.dialects}
      selected={props.selected}
      onChange={props.onChange}
      isMobile={props.isMobile}
      formatOption={formatDialect}
    />
  );
}
