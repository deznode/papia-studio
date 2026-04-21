"use client";

import { useCallback, type ChangeEvent, type ReactNode } from "react";
import { Moon, Palette, Sun } from "lucide-react";

import { useTheme } from "@/context/ThemeContext";
import { BRAND_OPTIONS, type BrandTheme } from "@/lib/settings/types";
import { Switch } from "@/components/ui/Switch";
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
    (e: ChangeEvent<HTMLSelectElement>) => {
      setBrandTheme(e.target.value as BrandTheme);
      onSettingChange();
    },
    [setBrandTheme, onSettingChange]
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
      <SettingsRow
        icon={Palette}
        label="Brand Theme"
        description="Switch visual identity for evaluation"
      >
        <select
          value={brandTheme}
          onChange={handleBrandChange}
          className="rounded-md border border-border bg-background px-2 py-1 text-sm"
          aria-label="Select brand theme"
        >
          {BRAND_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </SettingsRow>
    </SettingsCard>
  );
}
