/**
 * Settings Types and Storage Keys
 *
 * Defines the shape of application settings and localStorage keys.
 */

import type { DialectPreference } from '@papia/text-core';

/**
 * Application settings stored in localStorage.
 */
export interface AppSettings {
  /** Color theme preference */
  theme: 'light' | 'dark';
  /** Default dialect for new documents */
  defaultDialect: DialectPreference;
  /** Autosave interval in milliseconds (0 = disabled) */
  autosaveInterval: number;
  /** Whether ALUPEC orthography linting is enabled */
  alupecEnabled: boolean;
  /** Whether glossary term enforcement is enabled */
  glossaryEnabled: boolean;
}

/**
 * localStorage keys for settings.
 * All keys follow the 'skrebe-*' naming convention.
 */
export const STORAGE_KEYS = {
  theme: 'skrebe-theme',
  defaultDialect: 'skrebe-default-dialect',
  autosaveInterval: 'skrebe-autosave-interval',
  alupecEnabled: 'skrebe-alupec-enabled',
  glossaryEnabled: 'skrebe-glossary-enabled',
} as const;

/**
 * Autosave interval options for the settings UI.
 */
export const AUTOSAVE_OPTIONS = [
  { value: 500, label: 'Fast (500ms)' },
  { value: 1000, label: 'Normal (1s)' },
  { value: 2000, label: 'Relaxed (2s)' },
  { value: 5000, label: 'Slow (5s)' },
  { value: 0, label: 'Disabled' },
] as const;

/**
 * Type for individual setting keys.
 */
export type SettingKey = keyof AppSettings;
