"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { BookOpen, ChevronRight } from "lucide-react";

import { SettingsCard, SettingsRow } from "./SettingsCard";

export function DictionarySection(): ReactNode {
  return (
    <SettingsCard title="Dictionary">
      <SettingsRow
        icon={BookOpen}
        label="Dictionary Browser"
        description="Browse and correct ALUPEC dictionary entries"
      >
        <Link
          href="/dictionary"
          className="flex items-center gap-1 text-sm text-foreground-muted transition-colors hover:text-foreground"
        >
          Open
          <ChevronRight className="h-4 w-4" />
        </Link>
      </SettingsRow>
    </SettingsCard>
  );
}
