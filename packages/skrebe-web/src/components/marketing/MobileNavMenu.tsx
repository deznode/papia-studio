"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { NAV_LINKS } from "./nav-links";

/**
 * The header's navigation on phones.
 *
 * Below `sm` the five right-hand items cannot fit: every label is
 * `whitespace-nowrap`, the theme toggle is a fixed 32px box, and at 320px the
 * header's min-content width came to 442px — the page scrolled sideways on
 * every route (found by the T-21 sweep). Rather than drop `Tools` and
 * `How it works` from small screens, they move in here behind a disclosure.
 *
 * Open/close, Escape and outside-pointer dismissal follow the same pattern as
 * the editor header's mode chip (`Header.tsx`), so there is one dropdown
 * behaviour in the codebase rather than two.
 */
export function MobileNavMenu() {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Escape closes and returns focus to the trigger — otherwise focus is left
  // on an element that no longer exists and the tab order restarts.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node | null;
      if (!target) return;
      if (wrapperRef.current?.contains(target)) return;
      setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative inline-flex sm:hidden">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
        title={open ? "Close menu" : "Open menu"}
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

      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 z-50 mt-2 flex w-48 flex-col gap-0.5 rounded-lg border border-border bg-background p-1 shadow-xl"
        >
          {NAV_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="rounded-md px-2 py-2 text-[14px] text-foreground transition-colors duration-150 ease-out hover:bg-background-tertiary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
