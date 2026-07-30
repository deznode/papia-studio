import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

/**
 * A grid whose cells are separated by true 1px hairlines.
 *
 * The gap trick: the container paints `--border` and opens a 1px gap, each cell
 * paints `bg-background` over it, and `overflow-hidden` clips the gap at the
 * rounded corners. This gives dividers that never double up where cells meet
 * and never leave a stray edge when the grid reflows — which per-cell borders
 * cannot do once `auto-fit` changes the column count.
 *
 * Cells must set their own background; a transparent cell shows the hairline
 * colour as a block.
 */
export function HairlineGrid({
  className,
  ...rest
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn(
        "grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] gap-px overflow-hidden rounded-lg border border-border bg-border",
        className
      )}
      {...rest}
    />
  );
}

/**
 * A vertical stack of bordered rows — the studio's four supporting tools.
 *
 * Uses a bottom border on every child *except the last*, so the container's own
 * border is the only thing closing the stack. A border on every row would
 * double up against the container edge.
 */
export function HairlineRows({
  className,
  ...rest
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border [&>*:not(:last-child)]:border-b [&>*:not(:last-child)]:border-border",
        className
      )}
      {...rest}
    />
  );
}
