import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { isLocale, routing } from "@/i18n/routing";
import { HtmlLangSync } from "@/components/HtmlLangSync";

/**
 * The namespaces that reach a **client** component, and therefore the only
 * ones worth serializing across the RSC boundary.
 *
 * Left to itself, `NextIntlClientProvider` calls `getMessages()` and ships the
 * whole ~4KB catalog to the browser on every route — while every other
 * consumer (`Hero`, `StudioGrid`, `MarketingHeader`, …) is a server component
 * that already rendered its strings to HTML. With `force-dynamic` in the root
 * layout that payload is re-sent uncached on every request.
 *
 * Keep this in sync when a *client* component starts calling `useTranslations`:
 * a missing namespace throws on render, so the failure is loud and immediate.
 */
const CLIENT_NAMESPACES = [
  "localeSwitcher", // components/LocaleSwitcher.tsx
  "nav", // components/marketing/MobileNavMenu.tsx
] as const;

/**
 * The locale segment.
 *
 * `<html>` stays in the root layout — Next requires the root layout to own it,
 * and it reads the active locale via `getLocale()` rather than params (T-09).
 * This layout's job is narrower: validate the segment, pin the request locale,
 * and put the catalog on the client boundary.
 */

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  // A path like /xx/skrebe must 404, not quietly render English at a URL that
  // looks translated. `request.ts` throws for the same reason.
  if (!isLocale(locale)) notFound();

  setRequestLocale(locale);

  const messages = await getMessages();
  const clientMessages = Object.fromEntries(
    CLIENT_NAMESPACES.map((ns) => [ns, messages[ns]])
  );

  return (
    <NextIntlClientProvider messages={clientMessages}>
      {/* The root layout gets `<html lang>` right on every server render, but
          it lives above this segment — so a client-side locale change cannot
          update it. This closes that gap. */}
      <HtmlLangSync />
      {children}
    </NextIntlClientProvider>
  );
}
