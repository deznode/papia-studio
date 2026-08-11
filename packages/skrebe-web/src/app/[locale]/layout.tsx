import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { isLocale, routing } from "@/i18n/routing";
import { HtmlLangSync } from "@/components/HtmlLangSync";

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

  return (
    <NextIntlClientProvider>
      {/* The root layout gets `<html lang>` right on every server render, but
          it lives above this segment — so a client-side locale change cannot
          update it. This closes that gap. */}
      <HtmlLangSync />
      {children}
    </NextIntlClientProvider>
  );
}
