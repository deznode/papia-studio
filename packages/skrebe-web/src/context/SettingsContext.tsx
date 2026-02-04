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

interface SettingsContextValue {
  settings: AppSettings;
  setDefaultDialect: (dialect: DialectPreference) => void;
  setAutosaveInterval: (interval: number) => void;
  setAlupecEnabled: (enabled: boolean) => void;
  setGlossaryEnabled: (enabled: boolean) => void;
  isHydrated: boolean;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function loadSetting<T>(storageKey: string, defaultValue: T): T {
  if (typeof window === 'undefined') return defaultValue;

  const stored = localStorage.getItem(storageKey);
  if (stored === null) return defaultValue;

  if (typeof defaultValue === 'boolean') {
    return (stored === 'true') as T;
  }

  if (typeof defaultValue === 'number') {
    const parsed = parseInt(stored, 10);
    return (isNaN(parsed) ? defaultValue : parsed) as T;
  }

  return stored as T;
}

function loadAllSettings(): AppSettings {
  return {
    theme: loadSetting(STORAGE_KEYS.theme, DEFAULT_SETTINGS.theme),
    defaultDialect: loadSetting(STORAGE_KEYS.defaultDialect, DEFAULT_SETTINGS.defaultDialect),
    autosaveInterval: loadSetting(STORAGE_KEYS.autosaveInterval, DEFAULT_SETTINGS.autosaveInterval),
    alupecEnabled: loadSetting(STORAGE_KEYS.alupecEnabled, DEFAULT_SETTINGS.alupecEnabled),
    glossaryEnabled: loadSetting(STORAGE_KEYS.glossaryEnabled, DEFAULT_SETTINGS.glossaryEnabled),
  };
}

function saveSetting(storageKey: string, value: string | number | boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(storageKey, String(value));
}

interface SettingsProviderProps {
  children: ReactNode;
}

export function SettingsProvider({ children }: SettingsProviderProps): React.ReactNode {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isHydrated, setIsHydrated] = useState(false);

  useLayoutEffect(() => {
    setSettings(loadAllSettings());
    setIsHydrated(true);
  }, []);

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

  useEffect(() => {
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

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}
