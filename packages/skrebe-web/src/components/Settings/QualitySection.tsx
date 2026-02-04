'use client';

import * as React from 'react';
import { SpellCheck, BookText } from 'lucide-react';

import { useSettings } from '@/context/SettingsContext';
import { Switch } from '@/components/ui/Switch';
import { SettingsCard, SettingsRow } from './SettingsCard';

interface QualitySectionProps {
  onSettingChange: () => void;
}

/**
 * Quality Checks settings section.
 * Controls ALUPEC linting and glossary enforcement.
 */
export function QualitySection({ onSettingChange }: QualitySectionProps): React.ReactNode {
  const { settings, setAlupecEnabled, setGlossaryEnabled } = useSettings();

  const handleAlupecToggle = React.useCallback(
    (checked: boolean) => {
      setAlupecEnabled(checked);
      onSettingChange();
    },
    [setAlupecEnabled, onSettingChange]
  );

  const handleGlossaryToggle = React.useCallback(
    (checked: boolean) => {
      setGlossaryEnabled(checked);
      onSettingChange();
    },
    [setGlossaryEnabled, onSettingChange]
  );

  return (
    <SettingsCard title="Quality Checks">
      {/* ALUPEC Linting */}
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

      {/* Glossary Enforcement */}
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
    </SettingsCard>
  );
}
