"use client";

import type { CSSProperties } from "react";
import { useTranslations } from "next-intl";
import type { GlossaryPolicy } from "@papia/text-core";

/**
 * Per-policy CSS-var token name. Mirrors `PolicyChip.POLICY_TOKEN` so the
 * segmented control's active tint matches the chip the user sees in
 * `EntryDetail` after save.
 *
 * Owned by this primitive — `CreateGlossaryPolicyModal` used to hold the
 * canonical copy; Spec 052 W1/T-04 moves it here.
 */
export const POLICY_VAR: Record<GlossaryPolicy, string> = {
  must: "--success",
  should: "--warning",
  avoid: "--destructive",
  prefer: "--primary",
};

const DEFAULT_POLICIES: GlossaryPolicy[] = [
  "must",
  "should",
  "avoid",
  "prefer",
];

interface SegmentedPolicyProps {
  value: GlossaryPolicy;
  onChange: (next: GlossaryPolicy) => void;
  /** Optional subset/reordering; defaults to `["must","should","avoid"]`. */
  policies?: GlossaryPolicy[];
  /** Optional ARIA group label override. */
  ariaLabel?: string;
}

/**
 * Segmented policy control with semantic CSS-var tinting.
 *
 * Mobile-collapses to `grid grid-cols-{n} w-full` below `md:`; desktop renders
 * as `inline-flex` per the spec-049 chrome. Active pill carries an
 * `oklch(from var(<token>) l c h / 0.12)` background.
 */
export function SegmentedPolicy({
  value,
  onChange,
  policies = DEFAULT_POLICIES,
  ariaLabel,
}: SegmentedPolicyProps) {
  // Labels are the same `glossaryPolicy.*` words the Glossary panel's chips
  // use — one rendering per policy across the app, never the raw identifier.
  const t = useTranslations("glossaryPolicy");
  // Static class lookup so Tailwind's JIT scanner picks these up at build time.
  const gridCols: Record<number, string> = {
    1: "grid-cols-1",
    2: "grid-cols-2",
    3: "grid-cols-3",
    4: "grid-cols-4",
  };
  const colsClass = gridCols[policies.length] ?? "grid-cols-3";

  return (
    <div
      role="group"
      aria-label={ariaLabel ?? t("groupLabel")}
      className={`grid w-full ${colsClass} gap-0.5 rounded-[7px] border border-border bg-background p-0.5 md:inline-flex md:w-auto`}
    >
      {policies.map((p) => {
        const active = value === p;
        const token = POLICY_VAR[p];
        const activeStyle: CSSProperties = active
          ? {
              background: `oklch(from var(${token}) l c h / 0.12)`,
              color: `var(${token})`,
            }
          : {};
        const dotStyle: CSSProperties = active
          ? { background: `var(${token})` }
          : {};
        return (
          <button
            key={p}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(p)}
            style={activeStyle}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[5px] px-3.5 py-1 text-[12.5px] font-semibold transition-colors ${
              active ? "" : "text-foreground-muted hover:text-foreground"
            }`}
          >
            <span
              aria-hidden
              style={dotStyle}
              className={`h-1.5 w-1.5 rounded-full ${
                active ? "" : "bg-foreground-faint"
              }`}
            />
            {t(p)}
          </button>
        );
      })}
    </div>
  );
}
