'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';

import type { DialectPreference } from '@papia/text-core';
import { type AppSettings, STORAGE_KEYS, DEFAULT_SETTINGS } from '@/lib/settings';

/**
 * Context value interface with settings state and setters.
 */
interface SettingsContextValue {
  /** Current settings values */
  settings: AppSettings;
  /** Update the default dialect preference */
  setDefaultDialect: (dialect: DialectPreference) => void;
  /** Update the autosave interval */
  setAutosaveInterval: (interval: number) => void;
  /** Update ALUPEC linting enabled state */
  setAlupecEnabled: (enabled: boolean) => void;
  /** Update glossary enforcement enabled state */
  setGlossaryEnabled: (enabled: boolean) => void;
  /** Whether settings have been hydrated from localStorage */
  isHydrated: boolean;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

/**
 * Load a setting from localStorage with type safety.
 */
function loadSetting<K extends keyof AppSettings>(
  key: K,
  storageKey: string,
  defaultValue: AppSettings[K]
): AppSettings[K] {
  if (typeof window === 'undefined') return defaultValue;

  const stored = localStorage.getItem(storageKey);
  if (stored === null) return defaultValue;

  // Handle boolean settings
  if (typeof defaultValue === 'boolean') {
    return (stored === 'true') as AppSettings[K];
  }

  // Handle number settings
  if (typeof defaultValue === 'number') {
    const parsed = parseInt(stored, 10);
    return (isNaN(parsed) ? defaultValue : parsed) as AppSettings[K];
  }

  // Handle string settings (dialect, theme)
  return stored as AppSettings[K];
}

/**
 * Load all settings from localStorage.
 */
function loadAllSettings(): AppSettings {
  return {
    theme: loadSetting('theme', STORAGE_KEYS.theme, DEFAULT_SETTINGS.theme),
    defaultDialect: loadSetting('defaultDialect', STORAGE_KEYS.defaultDialect, DEFAULT_SETTINGS.defaultDialect),
    autosaveInterval: loadSetting('autosaveInterval', STORAGE_KEYS.autosaveInterval, DEFAULT_SETTINGS.autosaveInterval),
    alupecEnabled: loadSetting('alupecEnabled', STORAGE_KEYS.alupecEnabled, DEFAULT_SETTINGS.alupecEnabled),
    glossaryEnabled: loadSetting('glossaryEnabled', STORAGE_KEYS.glossaryEnabled, DEFAULT_SETTINGS.glossaryEnabled),
  };
}

/**
 * Save a setting to localStorage.
 */
function saveSetting(storageKey: string, value: string | number | boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(storageKey, String(value));
}

interface SettingsProviderProps {
  children: ReactNode;
}

/**
 * Settings provider that manages global application preferences.
 * Persists to localStorage and provides reactive state updates.
 *
 * Note: Theme is managed separately by ThemeContext for historical reasons,
 * but we include it here for completeness. Use useTheme() for theme changes.
 */
export function SettingsProvider({ children }: SettingsProviderProps): React.ReactNode {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isHydrated, setIsHydrated] = useState(false);

  // Hydrate settings from localStorage on mount
  useLayoutEffect(() => {
    const loaded = loadAllSettings();
    setSettings(loaded);
    setIsHydrated(true);
  }, []);

  // Individual setters that update state and persist to localStorage
  const setDefaultDialect = useCallback((dialect: DialectPreference) => {
    setSettings((prev) => ({ ...prev, defaultDialect: dialect }));
    saveSetting(STORAGE_KEYS.defaultDialect, dialect);
  }, []);

  const setAutosaveInterval = useCallback((interval: number) => {
    setSettings((prev) => ({ ...prev, autosaveInterval: interval }));
    saveSetting(STORAGE_KEYS.autosaveInterval, interval);
  }, []);

  const setAlupecEnabled = useCallback((enabled: boolean) => {
    setSettings((prev) => ({ ...prev, alupecEnabled: enabled }));
    saveSetting(STORAGE_KEYS.alupecEnabled, enabled);
  }, []);

  const setGlossaryEnabled = useCallback((enabled: boolean) => {
    setSettings((prev) => ({ ...prev, glossaryEnabled: enabled }));
    saveSetting(STORAGE_KEYS.glossaryEnabled, enabled);
  }, []);

  // Sync theme from ThemeContext to settings state (listen for changes)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    function handleStorageChange(e: StorageEvent): void {
      if (e.key === STORAGE_KEYS.theme && e.newValue) {
        setSettings((prev) => ({
          ...prev,
          theme: e.newValue as 'light' | 'dark',
        }));
      }
    }

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const value = useMemo(
    () => ({
      settings,
      setDefaultDialect,
      setAutosaveInterval,
      setAlupecEnabled,
      setGlossaryEnabled,
      isHydrated,
    }),
    [settings, setDefaultDialect, setAutosaveInterval, setAlupecEnabled, setGlossaryEnabled, isHydrated]
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

/**
 * Hook to access settings context.
 * Must be used within a SettingsProvider.
 */
export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}
