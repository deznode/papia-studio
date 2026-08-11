import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { getLocale } from "next-intl/server";
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";
import { HTML_LANG, OG_LOCALE, isLocale, routing } from "@/i18n/routing";

/**
 * The active locale, for the two things only the **root** layout can set.
 *
 * Next requires the root layout to own `<html>`, and this file sits above the
 * `[locale]` segment — so the locale cannot come from params here. `getLocale()`
 * reads it from the request config that `proxy.ts` negotiated.
 *
 * Falls back rather than throwing: this layout also wraps `/api` error pages
 * and `not-found`, which render outside a locale segment. A wrong `lang` there
 * is cosmetic; a crash is not.
 */
async function resolveLocale() {
  const locale = await getLocale();
  return isLocale(locale) ? locale : routing.defaultLocale;
}

/* Self-hosted by next/font — no runtime request to fonts.googleapis.com.
   Both are variable fonts, so the whole weight range the design system uses
   (Inter 400–800, JetBrains Mono 400–500) is covered by a single file each.
   globals.css composes these into the --font-sans / --font-mono tokens. */
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jetbrains-mono",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await resolveLocale();

  return {
    title: {
      template: "%s — Papia Studio",
      default: "Papia Studio",
    },
    description: "Tools for Cape Verdean Kriolu — speech, writing, and code.",
    openGraph: {
      siteName: "Papia Studio",
      type: "website",
      // Was hardcoded `en_US`, which told every crawler that the Kriolu pages
      // were English the moment `/kea` existed.
      locale: OG_LOCALE[locale],
    },
    twitter: {
      card: "summary",
    },
    other: {
      "theme-color": "#2B4ACB",
    },
  };
}

/**
 * Every route is dynamic, and stays that way.
 *
 * This predates the locale work: the Clerk migration added it so
 * `ClerkProvider` is always rendered (a conditional one crashed `useUser()`),
 * noting that the app pages read client-side IndexedDB and so gain nothing
 * from prerendering. next-intl's static rendering would need this removed —
 * but the reason it exists has not changed, so it stays, and ADR-0033 records
 * that as a decision rather than an oversight.
 *
 * Consequence worth knowing: `generateStaticParams` in the locale layout and
 * the docs routes is therefore **inert**. It is correct, and it will start
 * mattering the day this line goes.
 */
export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await resolveLocale();

  return (
    <html
      // Not cosmetic: with `lang="en"` a screen reader pronounces Kriolu with
      // English rules — to precisely the audience this locale exists for.
      lang={HTML_LANG[locale]}
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="antialiased">
        <ClerkProvider telemetry={{ disabled: true }}>
          <ThemeProvider>{children}</ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
