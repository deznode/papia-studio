import type { Metadata } from "next";
import SkrebeApp from "./SkrebeApp";

export const metadata: Metadata = {
  title: "Skrebe",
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
};

export default function SkrebePage() {
  return <SkrebeApp />;
}
