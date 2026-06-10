"use client";

import { useCallback, type ReactNode } from "react";
import { Hash } from "lucide-react";

import { useSettings } from "@/context/SettingsContext";
import { Switch } from "@/components/ui/Switch";
import { SettingsCard, SettingsRow } from "./SettingsCard";

interface AppearanceDisplaySectionProps {
  onSettingChange: () => void;
}

/** Appearance → Display group. Currently a single row: editor line numbers. */
export function AppearanceDisplaySection({
  onSettingChange,
}: AppearanceDisplaySectionProps): ReactNode {
  const { settings, setLineNumbers } = useSettings();

  const handleToggle = useCallback(
    (checked: boolean) => {
      setLineNumbers(checked);
      onSettingChange();
    },
    [setLineNumbers, onSettingChange]
  );

  return (
    <SettingsCard title="Display">
      <SettingsRow
        icon={Hash}
        label="Line numbers"
        description="Show line numbers in the monolingual editor. Bilingual mode always shows them."
        control={
          <Switch
            checked={settings.lineNumbers}
            onChange={handleToggle}
            aria-label="Toggle line numbers in monolingual editor"
          />
        }
      />
    </SettingsCard>
  );
}
