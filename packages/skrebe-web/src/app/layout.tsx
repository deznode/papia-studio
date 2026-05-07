import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";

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
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <ClerkProvider>
          <ThemeProvider>{children}</ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
