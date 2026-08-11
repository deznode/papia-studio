import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { Hero } from "@/components/marketing/Hero";
import { VerbStrip } from "@/components/marketing/VerbStrip";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { StudioGrid } from "@/components/marketing/StudioGrid";
import { DocsBand } from "@/components/marketing/DocsBand";
import { isLocalMode } from "@/lib/local-mode";
import { OG_LOCALE, isLocale, routing } from "@/i18n/routing";

/**
 * Page-level metadata **overrides** the root layout's, so the locale fix has to
 * be repeated here — setting it only in the root would have left the landing
 * page, the single most-shared URL, still claiming `en_US` under `/kea`.
 *
 * The title is a Kriolu tagline in both locales by design; it is the product's
 * name for itself, not a translated string.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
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
      locale: OG_LOCALE[isLocale(locale) ? locale : routing.defaultLocale],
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
    if (userId) redirect("/skrebe");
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
