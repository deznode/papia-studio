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
  aiModel: "gemini-3.1-flash-lite",
  tmFuzzyThreshold: 75,
};
