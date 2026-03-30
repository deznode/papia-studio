"use client";

import { useCallback, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";

import { useTheme } from "@/context/ThemeContext";
import { Switch } from "@/components/ui/Switch";
import { SettingsCard, SettingsRow } from "./SettingsCard";

interface AppearanceSectionProps {
  onSettingChange: () => void;
}

export function AppearanceSection({
  onSettingChange,
}: AppearanceSectionProps): ReactNode {
  const { theme, setTheme } = useTheme();

  const handleThemeToggle = useCallback(
    (checked: boolean) => {
      setTheme(checked ? "dark" : "light");
      onSettingChange();
    },
    [setTheme, onSettingChange]
  );

  return (
    <SettingsCard title="Appearance">
      <SettingsRow
        icon={theme === "dark" ? Moon : Sun}
        label="Dark Mode"
        description="Use dark color theme for the interface"
      >
        <Switch
          checked={theme === "dark"}
          onChange={handleThemeToggle}
          aria-label="Toggle dark mode"
        />
      </SettingsRow>
    </SettingsCard>
  );
}
