import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

export interface ChipProps extends ComponentPropsWithoutRef<"span"> {
  /**
   * `flagship` — the mono FLAGSHIP badge on the Skrebe card.
   * `audience` — neutral "Translators" / "Diaspora" tags.
   * `quadrant` — the Diátaxis tag in an article's meta row.
   */
  variant?: "flagship" | "audience" | "quadrant";
}

/* The 4px/5px radii are literal by design — these chips are deliberately
   tighter than `--radius`, which the Kabuverdianu brand theme raises to 10px
   and would round these into pills. */
const variants = {
  flagship:
    "rounded-[4px] px-[7px] py-[3px] font-mono text-[10px] text-primary bg-primary/8",
  audience:
    "rounded-[5px] px-[9px] py-[4px] text-[11px] font-semibold text-foreground-muted bg-background-tertiary",
  quadrant:
    "rounded-[5px] px-[9px] py-[4px] text-[11px] font-semibold text-primary bg-primary/8",
} as const;

export function Chip({ variant = "audience", className, ...rest }: ChipProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap",
        variants[variant],
        className
      )}
      {...rest}
    />
  );
}
