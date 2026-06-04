"use client";

import { useCallback, type ReactNode, type ChangeEvent } from "react";
import { Languages, Clock, ListOrdered } from "lucide-react";
import type { DialectPreference } from "@papia/text-core";

import { useSettings } from "@/context/SettingsContext";
import { AUTOSAVE_OPTIONS } from "@/lib/settings";
import { Switch } from "@/components/ui/Switch";
import { SettingsCard, SettingsRow } from "./SettingsCard";
import { cn } from "@/lib/utils";

interface EditorSectionProps {
  onSettingChange: () => void;
}

export function EditorSection({
  onSettingChange,
}: EditorSectionProps): ReactNode {
  const { settings, setDefaultDialect, setAutosaveInterval, setLineNumbers } =
    useSettings();

  const handleDialectChange = useCallback(
    (dialect: DialectPreference) => {
      setDefaultDialect(dialect);
      onSettingChange();
    },
    [setDefaultDialect, onSettingChange]
  );

  const handleAutosaveChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      setAutosaveInterval(parseInt(e.target.value, 10));
      onSettingChange();
    },
    [setAutosaveInterval, onSettingChange]
  );

  const handleLineNumbersToggle = useCallback(
    (checked: boolean) => {
      setLineNumbers(checked);
      onSettingChange();
    },
    [setLineNumbers, onSettingChange]
  );

  return (
    <SettingsCard title="Editor">
      <SettingsRow
        icon={Languages}
        label="Default Dialect"
        description="Dialect used for new documents"
      >
        <DialectToggle
          value={settings.defaultDialect}
          onChange={handleDialectChange}
        />
      </SettingsRow>
      <SettingsRow
        icon={Clock}
        label="Autosave Interval"
        description="How often changes are saved automatically"
      >
        <select
          value={settings.autosaveInterval}
          onChange={handleAutosaveChange}
          className="h-8 rounded-md border border-border bg-background px-2.5 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
        >
          {AUTOSAVE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </SettingsRow>
      <SettingsRow
        icon={ListOrdered}
        label="Line numbers"
        description="Show line numbers in the monolingual editor. Bilingual mode always shows them."
      >
        <Switch
          checked={settings.lineNumbers}
          onChange={handleLineNumbersToggle}
          aria-label="Toggle line numbers in monolingual editor"
        />
      </SettingsRow>
    </SettingsCard>
  );
}

const DIALECT_OPTIONS: { value: DialectPreference; label: string }[] = [
  { value: "sotavento", label: "Sotavento" },
  { value: "barlavento", label: "Barlavento" },
];

interface DialectToggleProps {
  value: DialectPreference;
  onChange: (dialect: DialectPreference) => void;
}

function DialectToggle({ value, onChange }: DialectToggleProps): ReactNode {
  return (
    <div
      className="relative flex rounded-lg border border-border bg-background-tertiary p-1"
      role="radiogroup"
      aria-label="Dialect selection"
    >
      {/* Sliding indicator */}
      <div
        className={cn(
          "absolute top-1 h-[calc(100%-8px)] w-[calc(50%-4px)] rounded-md bg-primary shadow-sm transition-all duration-150",
          value === "sotavento" ? "left-1" : "left-[calc(50%+2px)]"
        )}
        aria-hidden="true"
      />

      {DIALECT_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "relative z-10 flex flex-1 items-center justify-center rounded-md px-3 py-1.5 text-[11px] font-bold transition-colors",
            value === option.value
              ? "text-primary-foreground"
              : "text-foreground-faint hover:text-foreground"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
