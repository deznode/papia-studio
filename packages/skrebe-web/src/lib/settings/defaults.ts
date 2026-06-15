import { DEFAULT_GOOGLE_MODEL } from "../ai-providers";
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
  aiModel: DEFAULT_GOOGLE_MODEL,
  tmFuzzyThreshold: 75,
};
