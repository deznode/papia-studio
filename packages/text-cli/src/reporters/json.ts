import type { Diagnostic, ReporterSummary } from "../core/diagnostic.js";
import type { Reporter } from "./index.js";
import {
  buildEditorMap,
  contextFor,
  type EditorUrlMap,
  type EditorUrlsOptions,
} from "./editor-urls.js";

export type JsonReporterOptions = EditorUrlsOptions;

interface DiagnosticWithEditors extends Diagnostic {
  editors?: EditorUrlMap;
}

export class JsonReporter implements Reporter {
  private readonly editors: string[];
  private readonly templates: string[];
  private readonly skrebeHost: string | undefined;
  private readonly workspaceRoot: string;
  private readonly enrich: boolean;

  constructor(opts: JsonReporterOptions = {}) {
    this.editors = opts.editors ?? [];
    this.templates = opts.templates ?? [];
    this.skrebeHost = opts.skrebeHost;
    this.workspaceRoot = opts.workspaceRoot ?? process.cwd();
    this.enrich = this.editors.length > 0 || this.templates.length > 0;
  }

  format(diagnostics: Diagnostic[], summary: ReporterSummary): string {
    const out: (Diagnostic | DiagnosticWithEditors)[] = this.enrich
      ? diagnostics.map((d) => {
          const filePath = d.filePath ?? "<stdin>";
          const ctx = contextFor(
            filePath,
            d,
            this.workspaceRoot,
            this.skrebeHost
          );
          const editors = buildEditorMap(ctx, this.editors, this.templates);
          return editors ? { ...d, editors } : d;
        })
      : diagnostics;
    return JSON.stringify({ diagnostics: out, summary }, null, 2) + "\n";
  }
}
