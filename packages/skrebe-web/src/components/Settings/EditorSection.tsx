'use client';

import * as React from 'react';
import { Languages, Clock } from 'lucide-react';

import { useSettings } from '@/context/SettingsContext';
import { AUTOSAVE_OPTIONS } from '@/lib/settings';
import { SettingsCard, SettingsRow } from './SettingsCard';
import { cn } from '@/lib/utils';

import type { DialectPreference } from '@papia/text-core';

interface EditorSectionProps {
  onSettingChange: () => void;
}

/**
 * Editor settings section.
 * Controls default dialect and autosave interval.
 */
export function EditorSection({ onSettingChange }: EditorSectionProps): React.ReactNode {
  const { settings, setDefaultDialect, setAutosaveInterval } = useSettings();

  const handleDialectChange = React.useCallback(
    (dialect: DialectPreference) => {
      setDefaultDialect(dialect);
      onSettingChange();
    },
    [setDefaultDialect, onSettingChange]
  );

  const handleAutosaveChange = React.useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const value = parseInt(e.target.value, 10);
      setAutosaveInterval(value);
      onSettingChange();
    },
    [setAutosaveInterval, onSettingChange]
  );

  return (
    <SettingsCard title="Editor">
      {/* Default Dialect */}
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

      {/* Autosave Interval */}
      <SettingsRow
        icon={Clock}
        label="Autosave Interval"
        description="How often changes are saved automatically"
      >
        <select
          value={settings.autosaveInterval}
          onChange={handleAutosaveChange}
          className="h-8 rounded-md border border-border bg-background px-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {AUTOSAVE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </SettingsRow>
    </SettingsCard>
  );
}

interface DialectToggleProps {
  value: DialectPreference;
  onChange: (dialect: DialectPreference) => void;
}

/**
 * Segmented control for dialect selection.
 * Matches the pattern used in Header.tsx.
 */
function DialectToggle({ value, onChange }: DialectToggleProps): React.ReactNode {
  const options: { value: DialectPreference; label: string }[] = [
    { value: 'sotavento', label: 'Sotavento' },
    { value: 'barlavento', label: 'Barlavento' },
  ];

  return (
    <div
      className="relative flex p-1 bg-background-tertiary rounded-lg border border-border"
      role="radiogroup"
      aria-label="Dialect selection"
    >
      {/* Sliding indicator */}
      <div
        className={cn(
          'absolute top-1 h-[calc(100%-8px)] w-[calc(50%-4px)] bg-primary rounded-md transition-all duration-150 shadow-sm',
          value === 'sotavento' ? 'left-1' : 'left-[calc(50%+2px)]'
        )}
        aria-hidden="true"
      />

      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'relative z-10 flex flex-1 items-center justify-center px-3 py-1.5 rounded-md text-[11px] font-bold transition-colors',
            value === option.value
              ? 'text-primary-foreground'
              : 'text-foreground-faint hover:text-foreground'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
