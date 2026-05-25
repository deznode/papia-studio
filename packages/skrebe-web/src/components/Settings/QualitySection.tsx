"use client";

import { useCallback, type ReactNode } from "react";
import { SpellCheck, BookText, Ruler } from "lucide-react";

import { useSettings } from "@/context/SettingsContext";
import { Switch } from "@/components/ui/Switch";
import { SettingsCard, SettingsRow } from "./SettingsCard";

interface QualitySectionProps {
  onSettingChange: () => void;
}

export function QualitySection({
  onSettingChange,
}: QualitySectionProps): ReactNode {
  const { settings, setAlupecEnabled, setGlossaryEnabled, setStrictSpec } =
    useSettings();

  const handleAlupecToggle = useCallback(
    (checked: boolean) => {
      setAlupecEnabled(checked);
      onSettingChange();
    },
    [setAlupecEnabled, onSettingChange]
  );

  const handleGlossaryToggle = useCallback(
    (checked: boolean) => {
      setGlossaryEnabled(checked);
      onSettingChange();
    },
    [setGlossaryEnabled, onSettingChange]
  );

  const handleStrictSpecToggle = useCallback(
    (checked: boolean) => {
      setStrictSpec(checked);
      onSettingChange();
    },
    [setStrictSpec, onSettingChange]
  );

  return (
    <SettingsCard title="Quality Checks">
      <SettingsRow
        icon={SpellCheck}
        label="ALUPEC Linting"
        description="Highlight orthography violations in your Kriolu text"
      >
        <Switch
          checked={settings.alupecEnabled}
          onChange={handleAlupecToggle}
          aria-label="Toggle ALUPEC linting"
        />
      </SettingsRow>
      <SettingsRow
        icon={BookText}
        label="Glossary Enforcement"
        description="Enforce consistent terminology from your glossary"
      >
        <Switch
          checked={settings.glossaryEnabled}
          onChange={handleGlossaryToggle}
          aria-label="Toggle glossary enforcement"
        />
      </SettingsRow>
      <SettingsRow
        icon={Ruler}
        label="Spec-strict “and” rules"
        description="Also flag e-as-and (warning) and nudge ku for noun phrases (info). Off by default: e is the copula “is”, so this can false-positive on valid sentences."
      >
        <Switch
          checked={settings.strictSpec}
          onChange={handleStrictSpecToggle}
          aria-label="Toggle spec-strict and rules"
        />
      </SettingsRow>
    </SettingsCard>
  );
}
