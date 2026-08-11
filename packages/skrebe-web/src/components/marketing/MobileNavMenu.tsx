"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Menu, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Drawer } from "@/components/ui/Drawer";
import { useEscapeToClose } from "@/hooks/useEscapeToClose";
import { NAV_LINKS } from "./nav-links";

/** The `sm` breakpoint, restated so the JS gate and the CSS gate agree. */
const SM = 640;

interface MobileNavMenuProps {
  /**
   * The primary CTA, rendered by the **server** `MarketingHeader` and handed
   * down as children.
   *
   * It cannot be built in here: this is a client component, and
   * `hero.primaryCta` lives in a namespace `CLIENT_NAMESPACES`
   * (`app/[locale]/layout.tsx`) deliberately withholds from the browser
   * bundle. Whitelisting `hero` would ship the catalog's longest strings on
   * every route; restating the string under `nav.*` would let the header CTA
   * and the hero CTA drift, which sharing one key exists to prevent. Passing
   * the rendered element keeps the string on the server and the key shared.
   */
  children?: React.ReactNode;
}

/**
 * The header's navigation on phones.
 *
 * Below `sm` the five right-hand items cannot fit: every label is
 * `whitespace-nowrap`, the theme toggle is a fixed 32px box, and at 320px the
 * header's min-content width came to 442px — the page scrolled sideways on
 * every route (found by the T-21 sweep). Rather than drop `Tools` and
 * `How it works` from small screens, they move in here behind a disclosure.
 *
 * The disclosure is a right-side `Drawer`, not an anchored dropdown card: the
 * card left the page scrolling behind itself and gave the links a cramped
 * 192px. `Drawer` already supplies the backdrop, the body scroll lock and
 * Escape, so this file only owns the trigger and the panel contents.
 */
export function MobileNavMenu({ children }: MobileNavMenuProps) {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // `Drawer` closes on Escape too, but does not return focus to the control
  // that opened it. This does, and `setOpen(false)` is idempotent, so the two
  // firing together is harmless.
  useEscapeToClose(open, () => setOpen(false), buttonRef);

  // The trigger is hidden by `sm:hidden`, but `useBodyScrollLock` is an effect
  // and does not care about CSS: opening the drawer on a phone and then
  // rotating past `sm` would leave the page scroll-locked with nothing on
  // screen to unlock it. Closing on the breakpoint change is the fix.
  //
  // Subscribing to the media query rather than reading `useIsMobile()` and
  // reacting to the value: closing must happen when the viewport *crosses*
  // `sm`, not whenever a render observes a desktop width. Deriving it instead
  // would reopen the drawer on the way back down, and setting state from an
  // effect body is the cascade `react-hooks/set-state-in-effect` warns about.
  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${SM - 1}px)`);
    const close = () => setOpen(false);
    mql.addEventListener("change", close);
    return () => mql.removeEventListener("change", close);
  }, []);

  const label = open ? t("closeMenu") : t("openMenu");

  return (
    <div className="inline-flex sm:hidden">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        // One string for both, so a screen reader and a pointer user can never
        // be told different things about the same control.
        aria-label={label}
        title={label}
        // Matches the theme toggle's 32×32 bordered square so the two read as
        // a pair rather than two unrelated controls.
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border text-foreground-muted transition-colors duration-150 ease-out hover:bg-background-tertiary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        {open ? (
          <X className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
        ) : (
          <Menu className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
        )}
      </button>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        side="right"
        ariaLabel={t("menuLabel")}
      >
        {/* The drawer covers the header, and with it the trigger — so the
            panel needs a close control of its own. Backdrop and Escape both
            work, but neither is visible. Sized and placed to land where the
            hamburger was, so it reads as the same control. */}
        <div className="flex h-[var(--header-h)] shrink-0 items-center justify-end px-3">
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t("closeMenu")}
            title={t("closeMenu")}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border text-foreground-muted transition-colors duration-150 ease-out hover:bg-background-tertiary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <X className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>

        {/* A plain `nav` of links, not `role="menu"`/`menuitem`: the drawer is
            already a dialog, ARIA's menu pattern expects arrow-key roving
            focus this never had, and `menuitem` on an anchor hides the link
            role from assistive tech. */}
        <nav
          aria-label={t("menuLabel")}
          className="flex flex-col gap-0.5 px-3 pb-3"
        >
          {NAV_LINKS.map(({ href, messageKey }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className="rounded-md px-3 py-2.5 text-[15px] text-foreground transition-colors duration-150 ease-out hover:bg-background-tertiary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {t(messageKey)}
            </Link>
          ))}

          {children && (
            // The CTA arrives as server-rendered children, so it cannot be
            // given an `onClick` directly — the handler sits on the wrapper
            // and catches the click as it bubbles.
            <div
              onClick={() => setOpen(false)}
              className="mt-3 flex flex-col border-t border-border pt-3"
            >
              {children}
            </div>
          )}
        </nav>
      </Drawer>
    </div>
  );
}
