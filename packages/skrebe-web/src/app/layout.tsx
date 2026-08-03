import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";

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

export const metadata: Metadata = {
  title: {
    template: "%s — Papia Studio",
    default: "Papia Studio",
  },
  description: "Tools for Cape Verdean Kriolu — speech, writing, and code.",
  openGraph: {
    siteName: "Papia Studio",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary",
  },
  other: {
    "theme-color": "#2B4ACB",
  },
};

export const dynamic = "force-dynamic";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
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
