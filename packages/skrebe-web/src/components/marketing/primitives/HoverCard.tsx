import type { ComponentPropsWithoutRef } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

export interface HoverCardProps extends ComponentPropsWithoutRef<"div"> {
  /** Render the caller's own element instead of a `div` — the docs article
   *  card and the next-article card are anchors, not divs. */
  asChild?: boolean;
  /** Cards in the studio grid rest at `shadow-sm` and lift to `shadow-md`;
   *  flatter cards (the contribute card, the hub's article cards) do not. */
  shadow?: boolean;
}

/**
 * The card hover rule from the design system, in one place.
 *
 * Border warms to `primary/35` and — when `shadow` is set — the elevation
 * lifts one step, both over 150ms. Background barely moves. This replaces the
 * old ToolGrid scattered-sticker rotation (audit P2-3): eight call sites shared
 * the same string, so retuning the tint meant editing all eight.
 */
export function HoverCard({
  asChild = false,
  shadow = false,
  className,
  ...rest
}: HoverCardProps) {
  const Comp = asChild ? Slot : "div";

  return (
    <Comp
      className={cn(
        "rounded-xl border border-border bg-card transition-[border-color,box-shadow] duration-150 ease-out hover:border-primary/35",
        shadow && "shadow-sm hover:shadow-md",
        className
      )}
      {...rest}
    />
  );
}
