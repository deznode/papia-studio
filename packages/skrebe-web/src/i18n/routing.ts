import { hasLocale } from "next-intl";
import { defineRouting } from "next-intl/routing";

/**
 * The locale cookie's attributes, in one place.
 *
 * next-intl is the only writer — both on a document load (middleware) and on a
 * soft switch, where `createNavigation`'s `push`/`replace` call its own
 * `syncLocaleCookie` before navigating. This object is what both paths read, so
 * there is nothing left to keep in agreement.
 *
 * `maxAge` is the reason the object exists at all: next-intl defaults to a
 * *session* cookie, and ADR-0033 §3 wants a bare `papia.studio` link opened
 * next week to still land in Kriolu. `name` and `sameSite` restate next-intl's
 * own defaults deliberately — `defineRouting` is a pass-through, so anything
 * omitted here reads back as `undefined` even though the middleware fills it in
 * internally.
 */
export const LOCALE_COOKIE = {
  name: "NEXT_LOCALE",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax",
} as const;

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
  localeCookie: LOCALE_COOKIE,
});

export type Locale = (typeof routing.locales)[number];

/**
 * Narrowing guard — used by callers that must **404** on an unknown segment.
 *
 * Delegates to next-intl's own `hasLocale`, which takes `unknown`: that is what
 * lets `request.ts` narrow `string | undefined` in a single expression instead
 * of testing for `undefined` separately and then re-applying the fallback.
 */
export function isLocale(value: unknown): value is Locale {
  return hasLocale(routing.locales, value);
}

/**
 * Narrow or fall back to the default.
 *
 * The layouts and the marketing page all need "a `Locale`, whatever the
 * request said" — they were each writing the same ternary. Distinct from
 * `isLocale`, which the 404-ing callers still use directly.
 */
export function asLocale(value: unknown): Locale {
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
