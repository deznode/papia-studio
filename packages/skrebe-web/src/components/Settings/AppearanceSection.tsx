'use client';

import * as React from 'react';
import { Moon, Sun } from 'lucide-react';

import { useTheme } from '@/context/ThemeContext';
import { Switch } from '@/components/ui/Switch';
import { SettingsCard, SettingsRow } from './SettingsCard';

interface AppearanceSectionProps {
  onSettingChange: () => void;
}

/**
 * Appearance settings section.
 * Controls theme (light/dark mode).
 */
export function AppearanceSection({ onSettingChange }: AppearanceSectionProps): React.ReactNode {
  const { theme, setTheme } = useTheme();

  const handleThemeToggle = React.useCallback(
    (checked: boolean) => {
      setTheme(checked ? 'dark' : 'light');
      onSettingChange();
    },
    [setTheme, onSettingChange]
  );

  return (
    <SettingsCard title="Appearance">
      <SettingsRow
        icon={theme === 'dark' ? Moon : Sun}
        label="Dark Mode"
        description="Use dark color theme for the interface"
      >
        <Switch
          checked={theme === 'dark'}
          onChange={handleThemeToggle}
          aria-label="Toggle dark mode"
        />
      </SettingsRow>
    </SettingsCard>
  );
}
