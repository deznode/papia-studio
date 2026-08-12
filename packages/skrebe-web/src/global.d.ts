import type { routing } from "@/i18n/routing";

/**
 * next-intl's supported augmentation point.
 *
 * Declaring `Locale` makes `useLocale()` and `getLocale()` return the union
 * rather than `string`, which retires the `as Locale` cast in `LocaleSwitcher`
 * and the runtime re-guard in `HtmlLangSync` — both of which were standing in
 * for a type the library was willing to give us.
 *
 * `Messages: typeof en` is deliberately **not** declared. It would type-check
 * every `t()` key against `en.json`, but the catalog is addressed through
 * template literals built from data ids (`` t(`steps.${step.id}.${slot.from}`) ``
 * in `HowItWorks`/`OrthographyCard`), and TypeScript expands those to the full
 * cross-product — including combinations that legitimately do not exist. The
 * data↔catalog contract is checked at runtime instead, in
 * `__tests__/messages-parity.test.ts`, which covers the dynamic keys a type
 * could not reach anyway.
 */
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
  }
}
