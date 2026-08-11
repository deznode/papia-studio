import type { ComponentPropsWithoutRef } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export interface CtaLinkProps extends Omit<
  ComponentPropsWithoutRef<"a">,
  "href"
> {
  href: string;
  /**
   * `primary` — the conversion action (Open Skrebe, Start writing).
   * `secondary` — bordered, lower-commitment (Start talking, Suggest a fix).
   * `text` — a bare coloured link ("See how the linter works →").
   */
  variant?: "primary" | "secondary" | "text";
  size?: "sm" | "md" | "lg";
}

/** Type scale. Applies to every variant. */
const sizeText = {
  sm: "text-[13px] font-semibold",
  md: "text-[14px] font-semibold",
  lg: "text-[15px] font-semibold",
} as const;

/** Padding. Only the button-shaped variants take it. */
const sizePadding = {
  sm: "px-[14px] py-[7px]",
  md: "px-[18px] py-[10px]",
  lg: "px-[24px] py-[13px]",
} as const;

const variants = {
  primary:
    "rounded-md bg-primary text-primary-foreground hover:bg-primary-hover active:scale-[0.98]",
  secondary:
    "rounded-md border border-border text-foreground hover:bg-background-tertiary",
  text: "text-primary hover:text-primary-hover",
} as const;

/** An href that leaves the app — anything with a scheme. */
function isExternal(href: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(href);
}

/**
 * Every call-to-action on the marketing surface.
 *
 * Internal hrefs render next-intl's `Link` so navigation stays client-side
 * **and keeps the active locale prefix** — a reader on `/kea` who clicks a CTA
 * must not be dropped into English. External ones render a plain anchor
 * carrying `target="_blank"` and — mandatorily — `rel="noopener noreferrer"`.
 * Routing that choice through one component is what keeps a future external
 * link from shipping without the `rel`, and a future CTA from losing `/kea`.
 *
 * Focus is never signalled by colour alone (FR-021): every variant, including
 * the bare `text` one, shows the app's standard 2px ring.
 */
export function CtaLink({
  href,
  variant = "primary",
  size = "sm",
  className,
  children,
  ...rest
}: CtaLinkProps) {
  const classes = cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap transition-[color,background-color,box-shadow,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
    sizeText[size],
    variant !== "text" && sizePadding[size],
    variants[variant],
    className
  );

  if (isExternal(href)) {
    return (
      // `rest` is spread first so a caller cannot accidentally drop the
      // noopener/noreferrer pair by passing its own `rel` or `target`.
      <a
        {...rest}
        href={href}
        className={classes}
        target="_blank"
        rel="noopener noreferrer"
      >
        {children}
      </a>
    );
  }

  return (
    <Link href={href} className={classes} {...rest}>
      {children}
    </Link>
  );
}
