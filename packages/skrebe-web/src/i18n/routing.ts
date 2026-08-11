import { defineRouting } from "next-intl/routing";

/**
 * The UI locales. `kea` is the ISO 639-3 code for Kabuverdianu — the same code
 * the ALUPEC tooling uses, so nothing has to translate between identifiers.
 *
 * `localePrefix: "as-needed"` is the load-bearing choice: the default locale is
 * served without a prefix, so every `papia.studio` URL already in circulation
 * (and every `skrebe.app` link that 301s onto one, per ADR-0010) keeps working
 * byte-for-byte. Only Kriolu gets a visible `/kea` segment — which is the point,
 * since a Kriolu link has to survive being forwarded into a WhatsApp group.
 */
export const routing = defineRouting({
  locales: ["en", "kea"],
  defaultLocale: "en",
  localePrefix: "as-needed",
});

export type Locale = (typeof routing.locales)[number];

/** Narrowing guard — `request.ts` and the layouts both need it. */
export function isLocale(value: string): value is Locale {
  return (routing.locales as readonly string[]).includes(value);
}

/**
 * BCP-47 tags for `<html lang>` and Open Graph. Kept beside the locale list so
 * adding a locale without deciding its tag is a type error rather than a silent
 * fallback to English pronunciation in a screen reader.
 */
export const HTML_LANG: Record<Locale, string> = {
  en: "en",
  kea: "kea",
};

export const OG_LOCALE: Record<Locale, string> = {
  en: "en_US",
  kea: "kea_CV",
};
