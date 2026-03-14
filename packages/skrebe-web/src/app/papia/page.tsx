"use client";

import type { ReactNode } from "react";
import { BackendToggle } from "@/components/papia/BackendToggle";
import { RecordingInterface } from "@/components/papia/RecordingInterface";
import { PapiaIcon } from "@/components/icons/PapiaIcon";
import { AppHeader } from "@/components/AppHeader";

export default function PapiaPage(): ReactNode {
  return (
    <div className="min-h-dvh bg-background-secondary">
      <AppHeader
        title="Papia ASR"
        icon={<PapiaIcon className="h-5 w-5" />}
        maxWidth="max-w-none"
        actions={<BackendToggle />}
      />

      {/* Main content */}
      <main className="flex flex-col items-center">
        <div className="mx-auto w-full max-w-[600px]">
          <RecordingInterface />
        </div>
      </main>
    </div>
  );
}
