import type { Diagnostic, ReporterSummary } from "../core/diagnostic.js";
import { TextReporter, type TextReporterOptions } from "./text.js";
import { JsonReporter } from "./json.js";
import { MarkdownReporter, type MarkdownReporterOptions } from "./markdown.js";

export interface Reporter {
  format(diagnostics: Diagnostic[], summary: ReporterSummary): string;
}

export type ReporterName = "pretty" | "json" | "markdown";

export interface CreateReporterOptions {
  text?: TextReporterOptions;
  markdown?: MarkdownReporterOptions;
}

export function createReporter(
  name: ReporterName,
  opts: CreateReporterOptions = {},
): Reporter {
  if (name === "json") return new JsonReporter();
  if (name === "markdown") return new MarkdownReporter(opts.markdown);
  return new TextReporter(opts.text);
}

export { TextReporter, JsonReporter, MarkdownReporter };
export type { TextReporterOptions, MarkdownReporterOptions };
