"use client";

import type { ReactNode } from "react";
import { Mic } from "lucide-react";

import { BackendToggle } from "@/components/papia/BackendToggle";
import { SettingsCard, SettingsRow } from "./SettingsCard";

interface SpeechSectionProps {
  onSettingChange: () => void;
}

export function SpeechSection({
  onSettingChange,
}: SpeechSectionProps): ReactNode {
  return (
    <SettingsCard title="Speech Recognition">
      <SettingsRow
        icon={Mic}
        label="Backend"
        description="Choose local or cloud inference"
      >
        <BackendToggle onModeChange={onSettingChange} />
      </SettingsRow>
    </SettingsCard>
  );
}
