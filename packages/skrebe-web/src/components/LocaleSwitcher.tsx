"use client";

import { useCallback, useRef, useState } from "react";
import { Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import { useEscapeToClose } from "@/hooks/useEscapeToClose";
import { cn } from "@/lib/utils";

interface LocaleSwitcherProps {
  className?: string;
  /**
   * Icon stroke width. The marketing header's bordered square wants the
   * handoff's 1.8; the app sidebar keeps lucide's default 2. Mirrors
   * `ThemeToggle`, which sits beside this in both places.
   */
  strokeWidth?: number;
}

/**
 * The language control, mounted wherever `ThemeToggle` is.
 *
 * It copies that component's **affordance** and not its **persistence**: theme
 * is a `localStorage` toggle, but locale has to be legible to middleware, so it
 * is a URL plus a cookie.
 *
 * A menu rather than a two-state toggle, because each language is named in its
 * own language — a toggle would have to label itself with the language you are
 * *not* reading, which is exactly the string a reader cannot parse.
 */
export function LocaleSwitcher({
  className,
  strokeWidth,
}: LocaleSwitcherProps) {
  const t = useTranslations("localeSwitcher");
  const active = useLocale();
  const router = useRouter();
  // next-intl's `usePathname` returns the path **without** the locale prefix,
  // which is what makes `/kea/dictionary` ↔ `/dictionary` a one-liner.
  const pathname = usePathname();

  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // One stable identity for both dismissal hooks. `useOnClickOutside` lists its
  // handler in its deps, so an inline arrow would tear down and re-add a
  // `document` listener on every render of the host — and this component now
  // sits in the editor sidebar, which re-renders on every keystroke.
  const close = useCallback(() => setOpen(false), []);

  useEscapeToClose(open, close, buttonRef);

  useOnClickOutside(wrapperRef, close, open, "pointerdown");

  function choose(locale: Locale) {
    setOpen(false);
    // Same path, other locale. `replace` rather than `push` so the language
    // switch does not put a duplicate of the current page in the back stack.
    //
    // This also persists the choice: `createNavigation`'s handlers call
    // next-intl's `syncLocaleCookie` with `routing.localeCookie` before
    // navigating, which is what makes a later bare `papia.studio` visit still
    // land in Kriolu (ADR-0033 §3). Not `localStorage` (where theme lives) and
    // not `db.userPreferences` — `proxy.ts` runs before either is readable, and
    // it is the middleware that has to act on the preference.
    router.replace(pathname, { locale });
  }

  const label = t("label");

  return (
    <div ref={wrapperRef} className="relative inline-flex">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        // Accessible name and tooltip are one string, so a screen reader and a
        // pointer user can never be told different things (the ThemeToggle
        // invariant, FR-003).
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex items-center justify-center rounded-md border border-transparent p-1.5 text-foreground-faint transition-all hover:border-border hover:bg-background-tertiary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
          className
        )}
      >
        {/* `Globe`, not `Languages`: that glyph already means "translate this
            document" in `EditorView` and "bilingual" in `StartChooser`. One
            icon cannot carry both that and "change the interface language". */}
        <Globe
          className="h-4 w-4"
          strokeWidth={strokeWidth}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={label}
          className="absolute top-full right-0 z-50 mt-2 flex w-40 flex-col gap-0.5 rounded-lg border border-border bg-background p-1 shadow-xl"
        >
          {routing.locales.map((locale) => (
            <button
              key={locale}
              type="button"
              role="menuitemradio"
              aria-checked={locale === active}
              onClick={() => choose(locale)}
              className={cn(
                "rounded-md px-2 py-2 text-left text-[14px] transition-colors duration-150 ease-out hover:bg-background-tertiary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                locale === active
                  ? "font-semibold text-foreground"
                  : "text-foreground-muted"
              )}
            >
              {/* Each language named in its own language — never translated,
                  which is why both catalogs carry identical values here. */}
              {t(locale)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
