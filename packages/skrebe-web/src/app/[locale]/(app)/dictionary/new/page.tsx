import type { Metadata } from "next";
import { Suspense } from "react";
import { DictionaryWorkbench } from "@/components/Dictionary/DictionaryWorkbench";

export const metadata: Metadata = {
  title: "Add a word — Dictionary",
  description: "Submit a new Kriolu word to the community dataset.",
};

// `/dictionary/new` renders the same workbench as `/dictionary`; the
// workbench detects this pathname via `usePathname()` and opens the
// Add-word modal. Closing the modal navigates back to `/dictionary`.
export default function DictionaryNew(): React.ReactNode {
  return (
    <Suspense>
      <DictionaryWorkbench />
    </Suspense>
  );
}
