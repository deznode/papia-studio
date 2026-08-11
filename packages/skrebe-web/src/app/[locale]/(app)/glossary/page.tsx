import type { Metadata } from "next";
import { Suspense } from "react";
import { GlossaryEditor } from "@/components/Glossary/GlossaryEditor";

export const metadata: Metadata = {
  title: "Glossary",
  description:
    "Edit the global glossary: normative translation rules shared across all documents.",
};

export default function GlossaryPage(): React.ReactNode {
  return (
    <Suspense>
      <GlossaryEditor />
    </Suspense>
  );
}
