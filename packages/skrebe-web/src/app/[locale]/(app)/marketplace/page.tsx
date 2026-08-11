import type { Metadata } from "next";
import { Suspense } from "react";
import { MarketplacePage } from "@/components/Marketplace/MarketplacePage";

export const metadata: Metadata = {
  title: "Marketplace",
  description:
    "Browse and install community glossary presets for Cape Verdean Kriolu.",
};

export default function Marketplace(): React.ReactNode {
  return (
    <Suspense>
      <MarketplacePage />
    </Suspense>
  );
}
