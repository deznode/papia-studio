import type { Diagnostic, ReporterSummary } from "../core/diagnostic.js";
import { TextReporter, type TextReporterOptions } from "./text.js";
import { JsonReporter } from "./json.js";

export interface Reporter {
  format(diagnostics: Diagnostic[], summary: ReporterSummary): string;
}

export type ReporterName = "pretty" | "json";

export interface CreateReporterOptions {
  text?: TextReporterOptions;
}

export function createReporter(
  name: ReporterName,
  opts: CreateReporterOptions = {},
): Reporter {
  if (name === "json") return new JsonReporter();
  return new TextReporter(opts.text);
}

export { TextReporter, JsonReporter };
export type { TextReporterOptions };
