import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RecordingInterface } from "@/components/papia/RecordingInterface";
import { SonuMark } from "@/components/icons/SonuMark";
import { WordmarkWithFlag } from "@/components/icons/WordmarkWithFlag";
import { AppHeader } from "@/components/AppHeader";

export const metadata: Metadata = {
  title: "Papia ASR",
  description: "Offline speech recognition for Cape Verdean Kriolu.",
};

export default function PapiaPage(): ReactNode {
  return (
    <div className="min-h-dvh bg-background-secondary">
      <AppHeader
        title="Papia ASR"
        icon={<SonuMark size={20} className="rounded" />}
      />

      <section className="mx-auto w-full max-w-[600px] px-6 pt-10 pb-2">
        <WordmarkWithFlag
          accent="Papia"
          word="ASR"
          size={48}
          subtitle="Offline speech recognition for Cape Verdean Kriolu"
        />
      </section>

      <main className="flex flex-col items-center">
        <div className="mx-auto w-full max-w-[600px]">
          <RecordingInterface />
        </div>
      </main>
    </div>
  );
}
