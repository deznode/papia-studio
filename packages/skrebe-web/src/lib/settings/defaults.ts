import type { AppSettings } from "./types";

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "light",
  defaultDialect: "sotavento",
  autosaveInterval: 500,
  alupecEnabled: true,
  glossaryEnabled: true,
  strictSpec: false,
  lineNumbers: false,
  aiProvider: "google",
  aiModel: "gemini-2.5-flash",
  tmFuzzyThreshold: 75,
};
