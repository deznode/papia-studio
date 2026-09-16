import type { ReactElement, ReactNode } from "react";
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "../../messages/en.json";
import kea from "../../messages/kea.json";
import { routing, type Locale } from "@/i18n/routing";

/**
 * Renders any locale-aware component with a real message catalog behind it.
 *
 * Marketing components under test are **server** components in production,
 * where `useTranslations` resolves from the request config. Under vitest they
 * run as plain client components, so they need the provider — and next-intl's
 * `Link` needs the locale from it to decide whether to add a `/kea` prefix.
 *
 * App-surface components (spec 070) are genuinely `"use client"` in
 * production, so the provider here mirrors what `(app)/layout.tsx` supplies at
 * runtime. Two differences from production are deliberate:
 *
 * - **The whole catalog is provided, not the narrowed set.** Production ships
 *   only `APP_CLIENT_NAMESPACES` / `MARKETING_CLIENT_NAMESPACES`
 *   (`src/i18n/client-namespaces.ts`); a test that had to know which group its
 *   component belongs to would break every time a namespace moved. The
 *   narrowing is covered directly by `__tests__/client-namespaces.test.ts`.
 * - **`next/navigation` is already mocked globally** in `src/test/setup-dom.ts`
 *   (`useRouter`, `usePathname`), so components that navigate need nothing
 *   extra here.
 *
 * The real catalogs are used rather than fixtures on purpose: a test that
 * asserts "Tools" should fail when someone edits `en.json`, because that edit
 * changes what a visitor reads.
 */

/**
 * The real catalogs, keyed by locale. Exported because suites that mock
 * `next-intl/server` (async server components cannot use the provider) need the
 * same map — `satisfies Record<Locale, …>` here means adding a third locale is
 * a type error in one place rather than a silent two-locale-only test there.
 */
export const CATALOGS = { en, kea } as const satisfies Record<
  Locale,
  Record<string, unknown>
>;

export function IntlHarness({
  children,
  locale = routing.defaultLocale,
}: {
  children: ReactNode;
  locale?: Locale;
}) {
  return (
    <NextIntlClientProvider locale={locale} messages={CATALOGS[locale]}>
      {children}
    </NextIntlClientProvider>
  );
}

/**
 * Passed as RTL's `wrapper` rather than wrapped inline, so the returned
 * `rerender` keeps the provider. Inline wrapping would drop it — `rerender`
 * replaces the whole tree — and the next render would throw for missing intl
 * context, a long way from the line that caused it.
 */
export function renderIntl(ui: ReactElement, locale: Locale = "en") {
  return render(ui, {
    wrapper: ({ children }) => (
      <IntlHarness locale={locale}>{children}</IntlHarness>
    ),
  });
}
