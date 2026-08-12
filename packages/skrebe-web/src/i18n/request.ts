import { getRequestConfig } from "next-intl/server";
import { isLocale, routing } from "./routing";

/**
 * Per-request catalog resolution.
 *
 * Deliberately **throws** on an unrecognised locale rather than falling back to
 * English. A silent fallback would mean `/xx/skrebe` quietly renders the English
 * site at a URL that looks translated — the failure would reach a reader before
 * it reached us. Failing loudly keeps `[locale]` honest.
 */
export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;

  // `isLocale` takes `unknown`, so this narrows `string | undefined` in one go.
  const locale = requested === undefined ? routing.defaultLocale : requested;

  if (!isLocale(locale)) {
    throw new Error(
      `Unsupported locale "${locale}". Known locales: ${routing.locales.join(", ")}.`
    );
  }

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
