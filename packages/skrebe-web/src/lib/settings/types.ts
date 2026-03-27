import type { DialectPreference } from "@papia/text-core";
import type { AIProvider } from "@/lib/ai-providers";

export interface AppSettings {
  theme: "light" | "dark";
  defaultDialect: DialectPreference;
  autosaveInterval: number;
  alupecEnabled: boolean;
  glossaryEnabled: boolean;
  aiProvider: AIProvider;
  aiModel: string;
  /** Fuzzy TM match threshold (75-100). Matches below this score are ignored. */
  tmFuzzyThreshold: number;
}

export const STORAGE_KEYS = {
  theme: "skrebe-theme",
  defaultDialect: "skrebe-default-dialect",
  autosaveInterval: "skrebe-autosave-interval",
  alupecEnabled: "skrebe-alupec-enabled",
  glossaryEnabled: "skrebe-glossary-enabled",
  aiProvider: "skrebe-ai-provider",
  aiModel: "skrebe-ai-model",
  tmFuzzyThreshold: "skrebe-tm-fuzzy-threshold",
} as const;

export const AUTOSAVE_OPTIONS = [
  { value: 500, label: "Fast (500ms)" },
  { value: 1000, label: "Normal (1s)" },
  { value: 2000, label: "Relaxed (2s)" },
  { value: 5000, label: "Slow (5s)" },
  { value: 0, label: "Disabled" },
] as const;
