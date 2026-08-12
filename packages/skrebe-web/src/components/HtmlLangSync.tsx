"use client";

import { useEffect } from "react";
import { useLocale } from "next-intl";
import { HTML_LANG } from "@/i18n/routing";

/**
 * Keeps `<html lang>` truthful across **client-side** locale changes.
 *
 * The root layout sets `lang` correctly on every server render, but it sits
 * *above* the `[locale]` segment, so a client navigation into another locale —
 * which is exactly what `LocaleSwitcher` performs, and what browser back does
 * afterwards — never re-renders it. The document then serves Kriolu while
 * still announcing `lang="en"`, and a screen reader reads it with English
 * pronunciation rules: the precise failure T-09 exists to prevent, on the most
 * likely path to Kriolu.
 *
 * Deliberately an effect on the DOM node rather than React-rendered state:
 * nothing in the React tree owns `<html>` at this depth, and `lang` is not a
 * prop this component could pass upward.
 */
export function HtmlLangSync() {
  const locale = useLocale();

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
