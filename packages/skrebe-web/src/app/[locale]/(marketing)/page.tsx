import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { Hero } from "@/components/marketing/Hero";
import { VerbStrip } from "@/components/marketing/VerbStrip";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { StudioGrid } from "@/components/marketing/StudioGrid";
import { DocsBand } from "@/components/marketing/DocsBand";
import { getLocale } from "next-intl/server";
import { isLocalMode } from "@/lib/local-mode";
import { redirect } from "@/i18n/navigation";
import { OG_LOCALE, asLocale } from "@/i18n/routing";

/**
 * Page-level metadata **overrides** the root layout's, so the locale fix has to
 * be repeated here — setting it only in the root would have left the landing
 * page, the single most-shared URL, still claiming `en_US` under `/kea`.
 *
 * Reads `getLocale()` rather than taking `params`, matching the root layout:
 * the value is the same one next-intl already negotiated, and threading the
 * segment through only to widen it to `string` and narrow it back was a
 * round-trip that bought nothing.
 *
 * The title is a Kriolu tagline in both locales by design; it is the product's
 * name for itself, not a translated string.
 */
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const title = "Papia Studio — Bu ta papia. Nu ta skrebe.";
  const description =
    "Tools for Cape Verdean Kriolu — speech, writing, and code.";

  return {
    title: { absolute: title },
    description,
    openGraph: {
      title,
      description,
      siteName: "Papia Studio",
      type: "website",
      locale: OG_LOCALE[asLocale(locale)],
      images: ["/opengraph-image"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/opengraph-image"],
    },
  };
}

export default async function MarketingHome() {
  // ADR-0012 Principle 2: in local mode, Clerk middleware is bypassed so auth()
  // would throw. Treat local dev as signed-out — render marketing page.
  if (!isLocalMode()) {
    const { userId } = await auth();
    if (userId) redirect({ href: "/skrebe", locale: await getLocale() });
  }

  return (
    <>
      <Hero />
      <VerbStrip />
      <HowItWorks />
      <StudioGrid />
      <DocsBand />
    </>
  );
}
