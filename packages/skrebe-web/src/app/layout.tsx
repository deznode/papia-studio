import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";
import { SettingsProvider } from "@/context/SettingsContext";
import { StorageModeProvider } from "@/components/storage/StorageModeProvider";
import { SonnerToaster } from "@/components/ui/SonnerToaster";
import { DemoSeedLoader } from "@/components/DemoSeedLoader";
import { PanuDiTerra } from "@/components/PanuDiTerra";
import { FlagBarFooter } from "@/components/FlagBar";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  title: "Skrebe — Kriolu Translation Editor",
  description:
    "A translation editor for Cape Verdean Kriolu (ALUPEC). Write, translate, and review English-to-Kriolu translations with built-in quality checks.",
  openGraph: {
    title: "Skrebe — Kriolu Translation Editor",
    description:
      "Write, translate, and review English-to-Kriolu translations with built-in ALUPEC quality checks.",
    type: "website",
    locale: "en_US",
    siteName: "Skrebe",
  },
  twitter: {
    card: "summary",
    title: "Skrebe — Kriolu Translation Editor",
    description:
      "Write, translate, and review English-to-Kriolu translations with built-in ALUPEC quality checks.",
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
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <ClerkProvider>
          <ThemeProvider>
            <PanuDiTerra />
            <FlagBarFooter />
            <SettingsProvider>
              <StorageModeProvider>{children}</StorageModeProvider>
            </SettingsProvider>
            <SonnerToaster />
            <DemoSeedLoader />
          </ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
