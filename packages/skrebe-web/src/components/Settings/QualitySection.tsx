'use client';

import { useCallback, type ReactNode } from 'react';
import Link from 'next/link';
import { SpellCheck, BookText, BookOpen, ChevronRight } from 'lucide-react';

import { useSettings } from '@/context/SettingsContext';
import { Switch } from '@/components/ui/Switch';
import { SettingsCard, SettingsRow } from './SettingsCard';

interface QualitySectionProps {
  onSettingChange: () => void;
}

export function QualitySection({ onSettingChange }: QualitySectionProps): ReactNode {
  const { settings, setAlupecEnabled, setGlossaryEnabled } = useSettings();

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
        icon={BookOpen}
        label="Dictionary Browser"
        description="Browse and correct ALUPEC dictionary entries"
      >
        <Link
          href="/dictionary"
          className="flex items-center gap-1 text-sm text-foreground-muted hover:text-foreground transition-colors"
        >
          Open
          <ChevronRight className="h-4 w-4" />
        </Link>
      </SettingsRow>
    </SettingsCard>
  );
}
