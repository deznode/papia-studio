import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import './globals.css';
import { ThemeProvider } from '@/context/ThemeContext';
import { SettingsProvider } from '@/context/SettingsContext';
import { SonnerToaster } from '@/components/ui/SonnerToaster';

export const metadata: Metadata = {
  title: 'Skrebe — Kriolu Translation Editor',
  description:
    'A translation editor for Cape Verdean Kriolu (ALUPEC). Write, translate, and review English-to-Kriolu translations with built-in quality checks.',
  openGraph: {
    title: 'Skrebe — Kriolu Translation Editor',
    description:
      'Write, translate, and review English-to-Kriolu translations with built-in ALUPEC quality checks.',
    type: 'website',
    locale: 'en_US',
    siteName: 'Skrebe',
  },
  twitter: {
    card: 'summary',
    title: 'Skrebe — Kriolu Translation Editor',
    description:
      'Write, translate, and review English-to-Kriolu translations with built-in ALUPEC quality checks.',
  },
  other: {
    'theme-color': '#2B4ACB',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const content = (
    <ThemeProvider>
      <SettingsProvider>{children}</SettingsProvider>
      <SonnerToaster />
    </ThemeProvider>
  );

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        {process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? (
          <ClerkProvider>{content}</ClerkProvider>
        ) : (
          content
        )}
      </body>
    </html>
  );
}
