"use client";

import { useEffect } from "react";
import { HTML_LANG, type Locale } from "@/i18n/routing";

/**
 * Keeps `<html lang>` truthful across **client-side** locale changes.
 *
 * The root layout sets `lang` correctly on every server render, but it sits
 * *above* the `[locale]` segment, so a client navigation into another locale —
 * which is exactly what `LocaleSwitcher` performs, and what browser back does
 * afterwards — never re-renders it. The document then serves Kriolu while
 * still announcing `lang="en"`, and a screen reader reads it with English
 * pronunciation rules: the precise failure 068 T-09 exists to prevent, on the
 * most likely path to Kriolu.
 *
 * Deliberately an effect on the DOM node rather than React-rendered state:
 * nothing in the React tree owns `<html>` at this depth, and `lang` is not a
 * prop this component could pass upward.
 *
 * **Takes `locale` as a prop rather than calling `useLocale()`** (spec 070
 * T-01). Once the intl provider moved down into the route groups, this
 * component — which renders in `[locale]/layout.tsx`, above both groups — had
 * no provider above it, and `useLocale()` resolves through `use-intl`'s
 * `useIntlContext()`, which throws "No intl context found" rather than
 * degrading. The prop is the honest fix: this component never needed the
 * catalog, only the locale, and its parent layout has already validated one
 * out of `params`. The parent re-renders when the `[locale]` segment changes,
 * so the prop tracks client-side locale changes exactly as the hook did.
 */
export function HtmlLangSync({ locale }: { locale: Locale }) {
  useEffect(() => {
    const next = HTML_LANG[locale];
    // The server render already set this correctly, so the mount-time pass is
    // always a no-op; only a client-side locale change has work to do. This
    // component sits in the layout wrapping every route, so skipping the
    // write rather than repeating it is worth the line.
    if (document.documentElement.lang !== next) {
      document.documentElement.lang = next;
    }
  }, [locale]);

  return null;
}
