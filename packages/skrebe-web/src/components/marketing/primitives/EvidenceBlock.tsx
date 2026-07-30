import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

export interface EvidenceBlockProps extends ComponentPropsWithoutRef<"div"> {
  /**
   * `source` — the English input, held back at `foreground-muted`.
   * `output` — the Kriolu result, at full-strength `foreground`.
   *
   * The contrast between the two is the point of the "How it works" band: the
   * thing Skrebe produced reads stronger than the thing you gave it.
   */
  tone?: "source" | "output";
}

/**
 * The small monospace sample block inside the "How it works" cards.
 *
 * `overflow-x-auto` + `max-w-full` are load-bearing, not decorative — an
 * un-scrollable code sample is exactly the failure the audit's P1-1 mobile
 * overflow bug was.
 */
export function EvidenceBlock({
  tone = "source",
  className,
  ...rest
}: EvidenceBlockProps) {
  return (
    <div
      className={cn(
        "max-w-full overflow-x-auto rounded-md bg-background-tertiary px-[14px] py-[12px] font-mono text-[12px] leading-[1.7]",
        tone === "output" ? "text-foreground" : "text-foreground-muted",
        className
      )}
      {...rest}
    />
  );
}
