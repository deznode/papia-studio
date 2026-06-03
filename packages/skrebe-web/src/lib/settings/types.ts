import type { DialectPreference } from "@papia/text-core";
import type { AIProvider } from "@/lib/ai-providers";

export type BrandTheme = "classic" | "deznode" | "kabuverdianu" | "atlantic";

export const BRAND_THEMES: readonly BrandTheme[] = [
  "classic",
  "deznode",
  "kabuverdianu",
  "atlantic",
] as const;

export const BRAND_OPTIONS: readonly { value: BrandTheme; label: string }[] = [
  { value: "classic", label: "Classic" },
  { value: "deznode", label: "DezNode Professional" },
  { value: "kabuverdianu", label: "Kabuverdianu" },
  { value: "atlantic", label: "Atlantic" },
] as const;

export interface AppSettings {
  theme: "light" | "dark";
  defaultDialect: DialectPreference;
  autosaveInterval: number;
  alupecEnabled: boolean;
  glossaryEnabled: boolean;
  /**
   * Opt-in spec-strict "and" rules (`AND_COPULA` + `AND_NP_NUDGE`). Default
   * false: `e`-as-and carries a known copula false-positive trade-off, so the
   * stricter check stays off unless the user enables it. Mirrors vscode-papia.
   */
  strictSpec: boolean;
  /**
   * Spec 050 refactor / W4 §9 — show CM6 line-number gutter in the
   * **monolingual** editor (manuscript surface). Default off. Bilingual mode
   * always shows the gutter and ignores this preference.
   */
  lineNumbers: boolean;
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
  strictSpec: "skrebe-strict-spec",
  lineNumbers: "skrebe-line-numbers",
  aiProvider: "skrebe-ai-provider",
  aiModel: "skrebe-ai-model",
  tmFuzzyThreshold: "skrebe-tm-fuzzy-threshold",
  brandTheme: "skrebe-brand-theme",
} as const;

export const AUTOSAVE_OPTIONS = [
  { value: 500, label: "Fast (500ms)" },
  { value: 1000, label: "Normal (1s)" },
  { value: 2000, label: "Relaxed (2s)" },
  { value: 5000, label: "Slow (5s)" },
  { value: 0, label: "Disabled" },
] as const;
