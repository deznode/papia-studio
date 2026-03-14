"use client";

import { BackendToggle } from "@/components/papia/BackendToggle";
import { RecordingInterface } from "@/components/papia/RecordingInterface";
import { PapiaIcon } from "@/components/icons/PapiaIcon";
import { PageHeader } from "@/components/PageHeader";
import { UserMenu } from "@/components/UserMenu";

export default function PapiaPage() {
  return (
    <div className="min-h-dvh bg-background-secondary">
      <PageHeader
        title="Papia ASR"
        icon={<PapiaIcon className="h-5 w-5" />}
        maxWidth="max-w-none"
        actions={
          <>
            <BackendToggle />
            <UserMenu isCollapsed={true} />
          </>
        }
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
