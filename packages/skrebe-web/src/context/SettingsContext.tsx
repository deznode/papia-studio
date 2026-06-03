"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";

import type { DialectPreference } from "@papia/text-core";
import type { AIProvider } from "@/lib/ai-providers";
import { PROVIDER_CONFIGS } from "@/lib/ai-providers";
import {
  type AppSettings,
  STORAGE_KEYS,
  DEFAULT_SETTINGS,
} from "@/lib/settings";

interface SettingsContextValue {
  settings: AppSettings;
  setDefaultDialect: (dialect: DialectPreference) => void;
  setAutosaveInterval: (interval: number) => void;
  setAlupecEnabled: (enabled: boolean) => void;
  setGlossaryEnabled: (enabled: boolean) => void;
  setStrictSpec: (enabled: boolean) => void;
  setLineNumbers: (enabled: boolean) => void;
  setAIProvider: (provider: AIProvider) => void;
  setAIModel: (model: string) => void;
  setTMFuzzyThreshold: (threshold: number) => void;
  isHydrated: boolean;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function loadSetting<T>(storageKey: string, defaultValue: T): T {
  if (typeof window === "undefined") return defaultValue;

  const stored = localStorage.getItem(storageKey);
  if (stored === null) return defaultValue;

  if (typeof defaultValue === "boolean") {
    return (stored === "true") as T;
  }

  if (typeof defaultValue === "number") {
    const parsed = parseInt(stored, 10);
    return (isNaN(parsed) ? defaultValue : parsed) as T;
  }

  return stored as T;
}

function loadAllSettings(): AppSettings {
  const aiProvider = loadSetting(
    STORAGE_KEYS.aiProvider,
    DEFAULT_SETTINGS.aiProvider
  ) as AIProvider;
  const savedModel = loadSetting(
    STORAGE_KEYS.aiModel,
    DEFAULT_SETTINGS.aiModel
  );
  const validModels =
    PROVIDER_CONFIGS[aiProvider]?.models.map((m) => m.id) ?? [];
  const aiModel = validModels.includes(savedModel)
    ? savedModel
    : PROVIDER_CONFIGS[aiProvider].defaultModel;

  return {
    theme: loadSetting(STORAGE_KEYS.theme, DEFAULT_SETTINGS.theme),
    defaultDialect: loadSetting(
      STORAGE_KEYS.defaultDialect,
      DEFAULT_SETTINGS.defaultDialect
    ),
    autosaveInterval: loadSetting(
      STORAGE_KEYS.autosaveInterval,
      DEFAULT_SETTINGS.autosaveInterval
    ),
    alupecEnabled: loadSetting(
      STORAGE_KEYS.alupecEnabled,
      DEFAULT_SETTINGS.alupecEnabled
    ),
    glossaryEnabled: loadSetting(
      STORAGE_KEYS.glossaryEnabled,
      DEFAULT_SETTINGS.glossaryEnabled
    ),
    strictSpec: loadSetting(
      STORAGE_KEYS.strictSpec,
      DEFAULT_SETTINGS.strictSpec
    ),
    lineNumbers: loadSetting(
      STORAGE_KEYS.lineNumbers,
      DEFAULT_SETTINGS.lineNumbers
    ),
    aiProvider,
    aiModel,
    tmFuzzyThreshold: loadSetting(
      STORAGE_KEYS.tmFuzzyThreshold,
      DEFAULT_SETTINGS.tmFuzzyThreshold
    ),
  };
}

function saveSetting(
  storageKey: string,
  value: string | number | boolean
): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(storageKey, String(value));
}

interface SettingsProviderProps {
  children: ReactNode;
}

export function SettingsProvider({
  children,
}: SettingsProviderProps): React.ReactNode {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isHydrated, setIsHydrated] = useState(false);

  useLayoutEffect(() => {
    // One-time hydration from localStorage after mount. Initial render must use
    // DEFAULT_SETTINGS so the server pass and the client's first render match;
    // we then sync the persisted values in. This setState-in-effect is the
    // intended pattern for hydrating from an external system (localStorage),
    // not a cascading-render bug.
    // eslint-disable-next-line react-hooks/set-state-in-effect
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

  const setStrictSpec = useCallback((enabled: boolean) => {
    setSettings((prev) => ({ ...prev, strictSpec: enabled }));
    saveSetting(STORAGE_KEYS.strictSpec, enabled);
  }, []);

  const setLineNumbers = useCallback((enabled: boolean) => {
    setSettings((prev) => ({ ...prev, lineNumbers: enabled }));
    saveSetting(STORAGE_KEYS.lineNumbers, enabled);
  }, []);

  const setAIProvider = useCallback((provider: AIProvider) => {
    const defaultModel = PROVIDER_CONFIGS[provider].defaultModel;
    setSettings((prev) => ({
      ...prev,
      aiProvider: provider,
      aiModel: defaultModel,
    }));
    saveSetting(STORAGE_KEYS.aiProvider, provider);
    saveSetting(STORAGE_KEYS.aiModel, defaultModel);
  }, []);

  const setAIModel = useCallback((model: string) => {
    setSettings((prev) => ({ ...prev, aiModel: model }));
    saveSetting(STORAGE_KEYS.aiModel, model);
  }, []);

  const setTMFuzzyThreshold = useCallback((threshold: number) => {
    setSettings((prev) => ({ ...prev, tmFuzzyThreshold: threshold }));
    saveSetting(STORAGE_KEYS.tmFuzzyThreshold, threshold);
  }, []);

  useEffect(() => {
    function handleStorageChange(e: StorageEvent): void {
      if (e.key === STORAGE_KEYS.theme && e.newValue) {
        setSettings((prev) => ({
          ...prev,
          theme: e.newValue as "light" | "dark",
        }));
      }
    }

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const value = useMemo(
    () => ({
      settings,
      setDefaultDialect,
      setAutosaveInterval,
      setAlupecEnabled,
      setGlossaryEnabled,
      setStrictSpec,
      setLineNumbers,
      setAIProvider,
      setAIModel,
      setTMFuzzyThreshold,
      isHydrated,
    }),
    [
      settings,
      setDefaultDialect,
      setAutosaveInterval,
      setAlupecEnabled,
      setGlossaryEnabled,
      setStrictSpec,
      setLineNumbers,
      setAIProvider,
      setAIModel,
      setTMFuzzyThreshold,
      isHydrated,
    ]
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
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
}
