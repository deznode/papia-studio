/**
 * Settings Defaults
 *
 * Default values for all application settings.
 * These match the existing behavior before settings were introduced.
 */

import type { AppSettings } from './types';

/**
 * Default settings values.
 * These preserve backward compatibility with existing behavior.
 */
export const DEFAULT_SETTINGS: AppSettings = {
  /** Light theme default, falls back to system preference in context */
  theme: 'light',
  /** Sotavento dialect (matches current document creation default) */
  defaultDialect: 'sotavento',
  /** 500ms autosave (matches current useAutosave default) */
  autosaveInterval: 500,
  /** ALUPEC linting enabled (matches current always-on behavior) */
  alupecEnabled: true,
  /** Glossary enforcement enabled (matches current always-on behavior) */
  glossaryEnabled: true,
};
