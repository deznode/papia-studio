import type { Diagnostic, ReporterSummary } from "../core/diagnostic.js";
import type { Reporter } from "./index.js";

export class JsonReporter implements Reporter {
  format(diagnostics: Diagnostic[], summary: ReporterSummary): string {
    return JSON.stringify({ diagnostics, summary }, null, 2) + "\n";
  }
}
