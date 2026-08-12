import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RecordingInterface } from "@/components/papia/RecordingInterface";
import { SidecarStatusBanner } from "@/components/papia/SidecarStatusBanner";
import { WordmarkWithFlag } from "@/components/icons/WordmarkWithFlag";
import { AppHeader } from "@/components/AppHeader";
import { WebExplainerGate } from "@/components/papia/WebExplainerGate";

export const metadata: Metadata = {
  title: "Papia",
  description: "Offline speech recognition for Cape Verdean Kriolu.",
};

export default function PapiaPage(): ReactNode {
  return (
    <div className="min-h-dvh bg-background-secondary">
      <AppHeader />

      <section className="mx-auto w-full max-w-[600px] px-6 pt-10 pb-2">
        <WordmarkWithFlag
          word="Papia"
          size={48}
          subtitle="Offline speech recognition for Cape Verdean Kriolu"
        />
      </section>

      <main className="flex flex-col items-center">
        <div className="mx-auto w-full max-w-[600px]">
          <WebExplainerGate>
            {/* Managed-sidecar status (ADR-0027 Phase 2). Byte-inert in a browser tab. */}
            <SidecarStatusBanner />
            <RecordingInterface />
          </WebExplainerGate>
        </div>
      </main>
    </div>
  );
}
