"use client";

import { useRef, useState } from "react";
import { Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { LOCALE_COOKIE, routing, type Locale } from "@/i18n/routing";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import { useEscapeToClose } from "@/hooks/useEscapeToClose";
import { cn } from "@/lib/utils";

/**
 * next-intl's own cookie, written by hand.
 *
 * Still necessary despite next-intl shipping `syncLocaleCookie`: that helper
 * early-returns unless `sec-fetch-dest` is `document`, so a soft
 * `router.replace` — which is exactly what `choose()` performs — never syncs.
 * Writing it here is what makes the choice survive the *next* unprefixed
 * visit: a reader who switches to Kriolu and later opens a bare
 * `papia.studio` link should still get Kriolu.
 *
 * The attributes come from `routing.localeCookie` rather than being restated,
 * so this write and next-intl's own agree on name, `maxAge` and `sameSite`.
 * They previously disagreed: next-intl defaults to a *session* cookie.
 *
 * Not `localStorage` (where theme lives) and not `db.userPreferences` —
 * `proxy.ts` runs before either is readable, and it is the middleware that has
 * to act on the preference. See ADR-0033.
 */
function persistLocale(locale: Locale) {
  const { name, maxAge, sameSite } = LOCALE_COOKIE;
  document.cookie = `${name}=${locale};path=/;max-age=${maxAge};samesite=${sameSite}`;
}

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
  const active = useLocale() as Locale;
  const router = useRouter();
  // next-intl's `usePathname` returns the path **without** the locale prefix,
  // which is what makes `/kea/dictionary` ↔ `/dictionary` a one-liner.
  const pathname = usePathname();

  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEscapeToClose(open, () => setOpen(false), buttonRef);

  useOnClickOutside(wrapperRef, () => setOpen(false), open, "pointerdown");

  function choose(locale: Locale) {
    setOpen(false);
    persistLocale(locale);
    // Same path, other locale. `replace` rather than `push` so the language
    // switch does not put a duplicate of the current page in the back stack.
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
