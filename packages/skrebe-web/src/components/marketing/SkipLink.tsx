import { useTranslations } from "next-intl";

/**
 * "Skip to main content" — the first focusable element on every marketing page.
 *
 * Closes the 2026-07-29 audit's P3 finding: neither `/` nor `/docs` had one.
 *
 * Off-screen via `left:-9999px` rather than `sr-only`/`display:none` so it stays
 * in the tab order and is announced normally; `:focus` (not `:focus-visible`)
 * pulls it back, because a keyboard user tabbing from the address bar must see
 * it even though the browser may not classify that as a "visible focus" moment.
 *
 * A same-page fragment, so a plain anchor — next-intl's `Link` would prefix it.
 */
export function SkipLink() {
  const t = useTranslations("a11y");

  return (
    <a
      href="#main"
      className="fixed top-2 left-[-9999px] z-[60] rounded-md bg-primary px-[14px] py-2 text-[13px] font-semibold text-primary-foreground focus:left-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
    >
      {t("skipToContent")}
    </a>
  );
}
