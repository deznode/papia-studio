import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Mic } from "lucide-react";
import { RecordingInterface } from "@/components/papia/RecordingInterface";
import { SidecarStatusBanner } from "@/components/papia/SidecarStatusBanner";
import { WordmarkWithFlag } from "@/components/icons/WordmarkWithFlag";
import { AppHeader } from "@/components/AppHeader";
import { WebExplainerGate } from "@/components/papia/WebExplainerGate";

/**
 * Copy comes from the landing page's Papia ASR card
 * (`tools.featured.papia-asr`), already native-speaker reviewed, so the page
 * and the card say the same thing in both locales. It is read on the server
 * and passed down as rendered elements, so the namespace never needs to ship
 * to the client (ADR-0033).
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("tools.featured.papia-asr");
  return { title: "Papia", description: t("description") };
}

export default async function PapiaPage(): Promise<ReactNode> {
  const t = await getTranslations("tools.featured.papia-asr");

  // In a browser Papia cannot transcribe: local mode needs the desktop
  // shell's sidecar and there is no cloud endpoint yet.
  const comingSoon = (
    <div className="mx-4 mt-8 flex flex-col items-center justify-center rounded-lg border border-border bg-background px-6 py-12 text-center shadow-sm">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Mic className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="mb-2 text-lg font-bold text-foreground">
        {t("comingSoon")}
      </h2>
      <p className="max-w-[400px] text-sm text-foreground-muted">
        {t("description")}
      </p>
    </div>
  );

  return (
    <div className="min-h-dvh bg-background-secondary">
      <AppHeader />

      <section className="mx-auto w-full max-w-[600px] px-6 pt-10 pb-2">
        <WordmarkWithFlag word="Papia" size={48} />
      </section>

      <main className="flex flex-col items-center">
        <div className="mx-auto w-full max-w-[600px]">
          <WebExplainerGate fallback={comingSoon}>
            {/* Managed-sidecar status (ADR-0027 Phase 2). Byte-inert in a browser tab. */}
            <SidecarStatusBanner />
            <RecordingInterface />
          </WebExplainerGate>
        </div>
      </main>
    </div>
  );
}
