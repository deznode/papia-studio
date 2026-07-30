import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { Hero } from "@/components/marketing/Hero";
import { VerbStrip } from "@/components/marketing/VerbStrip";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { StudioGrid } from "@/components/marketing/StudioGrid";
import { DocsBand } from "@/components/marketing/DocsBand";
import { isLocalMode } from "@/lib/local-mode";

export const metadata: Metadata = {
  title: { absolute: "Papia Studio — Bu ta papia. Nu ta skrebe." },
  description: "Tools for Cape Verdean Kriolu — speech, writing, and code.",
  openGraph: {
    title: "Papia Studio — Bu ta papia. Nu ta skrebe.",
    description: "Tools for Cape Verdean Kriolu — speech, writing, and code.",
    siteName: "Papia Studio",
    type: "website",
    locale: "en_US",
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Papia Studio — Bu ta papia. Nu ta skrebe.",
    description: "Tools for Cape Verdean Kriolu — speech, writing, and code.",
    images: ["/opengraph-image"],
  },
};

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
