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
/**
 * The locale cookie's attributes, in one place.
 *
 * Both sides write this cookie: `LocaleSwitcher` on a soft switch (next-intl's
 * own `syncLocaleCookie` early-returns unless `sec-fetch-dest` is `document`,
 * so a `router.replace` never syncs), and next-intl itself on a document load.
 * A shared const is what keeps them agreeing — they previously disagreed on
 * `maxAge`, because next-intl defaults to a *session* cookie while the switcher
 * wrote a year. The whole point (ADR-0033 §3) is that a bare `papia.studio`
 * link opened next week still lands in Kriolu.
 *
 * `name` and `sameSite` restate next-intl's own defaults deliberately:
 * `defineRouting` is a pass-through, so anything omitted here would read back
 * as `undefined` even though the middleware fills it in internally.
 */
export const LOCALE_COOKIE = {
  name: "NEXT_LOCALE",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax",
} as const;

export const routing = defineRouting({
  locales: ["en", "kea"],
  defaultLocale: "en",
  localePrefix: "as-needed",
  localeCookie: LOCALE_COOKIE,
});

export type Locale = (typeof routing.locales)[number];

/** Narrowing guard — `request.ts` and the layouts both need it. */
export function isLocale(value: string): value is Locale {
  return (routing.locales as readonly string[]).includes(value);
}

/**
 * Narrow or fall back to the default.
 *
 * The layouts and the marketing page all need "a `Locale`, whatever the
 * request said" — they were each writing the same ternary. Distinct from
 * `isLocale`, which callers that must **404** on an unknown segment still use.
 */
export function asLocale(value: string): Locale {
  return isLocale(value) ? value : routing.defaultLocale;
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
