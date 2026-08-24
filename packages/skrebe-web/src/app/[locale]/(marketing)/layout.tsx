import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { MarketingHeader } from "@/components/marketing/MarketingHeader";
import { Footer } from "@/components/marketing/Footer";
import { SkipLink } from "@/components/marketing/SkipLink";
import {
  MARKETING_CLIENT_NAMESPACES,
  pickNamespaces,
} from "@/i18n/client-namespaces";

/**
 * The marketing tree's catalog boundary (spec 070 T-01).
 *
 * Nearly every consumer here is a server component that has already rendered
 * its strings to HTML, so only the handful of namespaces a *client* component
 * reads is worth serializing across the RSC boundary. With `force-dynamic` in
 * the root layout (ADR-0033) that payload is re-sent uncached on every
 * request, which is what makes the narrowing worth doing at all.
 *
 * No `locale` prop: `NextIntlClientProviderServer` resolves it via
 * `getLocaleCached()` from the request that `setRequestLocale` pinned in the
 * parent layout.
 */
export default async function MarketingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const messages = await getMessages();

  return (
    <NextIntlClientProvider
      messages={pickNamespaces(messages, MARKETING_CLIENT_NAMESPACES)}
    >
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        {/* First in DOM order so it is the first tab stop (068 FR-002). */}
        <SkipLink />
        <MarketingHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer />
      </div>
    </NextIntlClientProvider>
  );
}
