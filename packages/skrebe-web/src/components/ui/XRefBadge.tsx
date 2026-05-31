"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface XRefBadgeProps {
  /** "g" = glossary link (dictionary side); "d" = dictionary link (glossary side). */
  variant: "g" | "d";
  /** Tooltip text — always required; surfaced via native `title=` + `aria-label`. */
  title: string;
  className?: string;
}

const VARIANT_CLASSES: Record<XRefBadgeProps["variant"], string> = {
  g: "bg-primary-muted text-primary",
  // D variant uses oklch derive syntax that Tailwind cannot pre-compile; styles below.
  d: "",
};

// D variant inline styles: bg = accent at 0.16 alpha, text = accent darkened by 0.12 lightness.
const D_STYLE: React.CSSProperties = {
  background: "oklch(from var(--accent) l c h / 0.16)",
  color: "oklch(from var(--accent) calc(l - 0.12) c h)",
};

export const XRefBadge = React.forwardRef<HTMLSpanElement, XRefBadgeProps>(
  function XRefBadge({ variant, title, className }, ref) {
    const letter = variant === "g" ? "G" : "D";
    return (
      <span
        ref={ref}
        title={title}
        aria-label={title}
        role="img"
        className={cn(
          "inline-flex h-4 w-4 shrink-0 cursor-help items-center justify-center rounded-sm leading-none font-extrabold select-none",
          "text-[10px]",
          VARIANT_CLASSES[variant],
          className
        )}
        style={variant === "d" ? D_STYLE : undefined}
      >
        {letter}
      </span>
    );
  }
);
