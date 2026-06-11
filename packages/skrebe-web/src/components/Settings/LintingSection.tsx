"use client";

import { useCallback, type ReactNode } from "react";
import { Ruler } from "lucide-react";

import { useSettings } from "@/context/SettingsContext";
import { Switch } from "@/components/ui/Switch";
import { SettingsCard, SettingsRow } from "./SettingsCard";

interface LintingSectionProps {
  onSettingChange: () => void;
}

/** Advanced → Linting group. Spec-strict "and" rules (off by default). */
export function LintingSection({
  onSettingChange,
}: LintingSectionProps): ReactNode {
  const { settings, setStrictSpec } = useSettings();

  const handleToggle = useCallback(
    (checked: boolean) => {
      setStrictSpec(checked);
      onSettingChange();
    },
    [setStrictSpec, onSettingChange]
  );

  return (
    <SettingsCard title="Linting">
      <SettingsRow
        icon={Ruler}
        label="Spec-strict “and” rules"
        description="Also flag e-as-and (warning) and nudge ku for noun phrases (info). Off by default: e is the copula “is”, so this can false-positive on valid sentences."
        control={
          <Switch
            checked={settings.strictSpec}
            onChange={handleToggle}
            aria-label="Toggle spec-strict and rules"
          />
        }
      />
    </SettingsCard>
  );
}
