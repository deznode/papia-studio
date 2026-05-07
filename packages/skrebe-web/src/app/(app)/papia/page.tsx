import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RecordingInterface } from "@/components/papia/RecordingInterface";
import { PapiaIcon } from "@/components/icons/PapiaIcon";
import { AppHeader } from "@/components/AppHeader";

export const metadata: Metadata = {
  title: "Papia ASR",
  description:
    "Offline speech recognition for Cape Verdean Kriolu (Brava dialect).",
};

export default function PapiaPage(): ReactNode {
  return (
    <div className="min-h-dvh bg-background-secondary">
      <AppHeader title="Papia ASR" icon={<PapiaIcon className="h-5 w-5" />} />

      {/* Main content */}
      <main className="flex flex-col items-center">
        <div className="mx-auto w-full max-w-[600px]">
          <RecordingInterface />
        </div>
      </main>
    </div>
  );
}
