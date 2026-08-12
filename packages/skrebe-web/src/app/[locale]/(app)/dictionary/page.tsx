import type { Metadata } from "next";
import { Suspense } from "react";
import { DictionaryWorkbench } from "@/components/Dictionary/DictionaryWorkbench";

export const metadata: Metadata = {
  title: "Dictionary",
  description: "Browse and correct ALUPEC dictionary entries.",
};

export default function Dictionary(): React.ReactNode {
  return (
    <Suspense>
      <DictionaryWorkbench />
    </Suspense>
  );
}
