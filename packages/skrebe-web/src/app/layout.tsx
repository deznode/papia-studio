import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Skrebe',
  description: 'Cape Verdean Kriolu writing and transcription tool',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="kea">
      <body className="antialiased">{children}</body>
    </html>
  );
}
