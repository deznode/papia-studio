import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

/**
 * The small uppercase label the marketing surface puts above headings and
 * inside cards ("KABUVERDIANU · ALUPEC", "HELP US IMPROVE", "ON THIS PAGE").
 *
 * 11px/700 uppercase at 0.2em tracking in `foreground-faint` — the design
 * repeats this exact combination eight times, which is why it is a component
 * rather than a copied class string.
 */
export function Eyebrow({
  className,
  children,
  ...rest
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn(
        "text-[11px] font-bold tracking-[0.2em] text-foreground-faint uppercase",
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
