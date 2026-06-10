"use client";

import { useCallback, type ReactNode } from "react";
import { Moon, Palette, Sun } from "lucide-react";

import { useTheme } from "@/context/ThemeContext";
import { BRAND_OPTIONS, type BrandTheme } from "@/lib/settings/types";
import { Switch } from "@/components/ui/Switch";
import { ResponsiveSelect } from "@/components/ui/ResponsiveSelect";
import { SettingsCard, SettingsRow } from "./SettingsCard";

interface AppearanceSectionProps {
  onSettingChange: () => void;
}

export function AppearanceSection({
  onSettingChange,
}: AppearanceSectionProps): ReactNode {
  const { theme, setTheme, brandTheme, setBrandTheme } = useTheme();

  const handleThemeToggle = useCallback(
    (checked: boolean) => {
      setTheme(checked ? "dark" : "light");
      onSettingChange();
    },
    [setTheme, onSettingChange]
  );

  const handleBrandChange = useCallback(
    (value: string) => {
      setBrandTheme(value as BrandTheme);
      onSettingChange();
    },
    [setBrandTheme, onSettingChange]
  );

  return (
    <SettingsCard title="Theme">
      <SettingsRow
        icon={theme === "dark" ? Moon : Sun}
        label="Dark mode"
        description="Use dark color theme for the interface"
        control={
          <Switch
            checked={theme === "dark"}
            onChange={handleThemeToggle}
            aria-label="Toggle dark mode"
          />
        }
      />
      <SettingsRow
        icon={Palette}
        label="Color theme"
        description="Switch visual identity for evaluation"
        stackOnMobile
        control={
          <ResponsiveSelect
            value={brandTheme}
            options={BRAND_OPTIONS.map((o) => ({
              value: o.value,
              label: o.label,
            }))}
            onChange={handleBrandChange}
            ariaLabel="Select color theme"
            sheetTitle="Color theme"
          />
        }
      />
    </SettingsCard>
  );
}
