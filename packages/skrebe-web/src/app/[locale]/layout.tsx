import { notFound } from "next/navigation";
import { isLocale, routing } from "@/i18n/routing";
import { setRequestLocale } from "next-intl/server";
import { HtmlLangSync } from "@/components/HtmlLangSync";

/**
 * The locale segment.
 *
 * `<html>` stays in the root layout — Next requires the root layout to own it,
 * and it reads the active locale via `getLocale()` rather than params (068
 * T-09). This layout's job is narrower: validate the segment and pin the
 * request locale.
 *
 * **It no longer owns the client catalog** (spec 070 T-01). It used to render
 * `NextIntlClientProvider` with a hand-written `CLIENT_NAMESPACES` allowlist,
 * which was right while every catalog consumer below it was a server component
 * on the marketing surface. The editor vertical inverts that: 458 of its 649
 * strings live in `"use client"` files, so the allowlist would have grown to
 * hold substantially the whole catalog and then shipped it to the marketing
 * surface too, which renders none of it.
 *
 * The provider now sits in each route group — `(marketing)/layout.tsx` and
 * `(app)/layout.tsx` — so each surface serializes only what it renders and
 * neither can regress the other. See `src/i18n/client-namespaces.ts`.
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
    <>
      {/* The root layout gets `<html lang>` right on every server render, but
          it lives above this segment — so a client-side locale change cannot
          update it. This closes that gap. `locale` is passed explicitly: the
          intl provider now lives *below* this layout, so there is no context
          here for `useLocale()` to read. */}
      <HtmlLangSync locale={locale} />
      {children}
    </>
  );
}
