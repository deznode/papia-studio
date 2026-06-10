"use client";

import { useCallback, type ReactNode } from "react";
import { Languages, Clock } from "lucide-react";
import type { DialectPreference } from "@papia/text-core";

import { useSettings } from "@/context/SettingsContext";
import { AUTOSAVE_OPTIONS } from "@/lib/settings";
import { Segmented } from "@/components/ui/Segmented";
import { ResponsiveSelect } from "@/components/ui/ResponsiveSelect";
import { SettingsCard, SettingsRow } from "./SettingsCard";

interface EditorSectionProps {
  onSettingChange: () => void;
}

const DIALECT_OPTIONS: readonly { value: DialectPreference; label: string }[] =
  [
    { value: "sotavento", label: "Sotavento" },
    { value: "barlavento", label: "Barlavento" },
  ];

export function EditorSection({
  onSettingChange,
}: EditorSectionProps): ReactNode {
  const { settings, setDefaultDialect, setAutosaveInterval } = useSettings();

  const handleDialectChange = useCallback(
    (value: DialectPreference) => {
      setDefaultDialect(value);
      onSettingChange();
    },
    [setDefaultDialect, onSettingChange]
  );

  const handleAutosaveChange = useCallback(
    (value: string) => {
      setAutosaveInterval(parseInt(value, 10));
      onSettingChange();
    },
    [setAutosaveInterval, onSettingChange]
  );

  return (
    <SettingsCard title="Editor">
      <SettingsRow
        icon={Languages}
        label="Default dialect"
        description="Dialect used for new documents"
        stackOnMobile
        control={
          <Segmented
            options={DIALECT_OPTIONS}
            value={settings.defaultDialect}
            onChange={handleDialectChange}
            ariaLabel="Dialect selection"
          />
        }
      />
      <SettingsRow
        icon={Clock}
        label="Autosave"
        description="How often changes are saved automatically"
        stackOnMobile
        control={
          <ResponsiveSelect
            value={String(settings.autosaveInterval)}
            options={AUTOSAVE_OPTIONS.map((o) => ({
              value: String(o.value),
              label: o.label,
            }))}
            onChange={handleAutosaveChange}
            ariaLabel="Autosave interval"
            sheetTitle="Autosave"
          />
        }
      />
    </SettingsCard>
  );
}
