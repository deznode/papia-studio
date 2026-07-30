import pc from "picocolors";
import type { Diagnostic, ReporterSummary } from "../core/diagnostic.js";
import type { Reporter } from "./index.js";

export interface TextReporterOptions {
  color?: boolean;
}

interface ColorFns {
  red(s: string): string;
  yellow(s: string): string;
  blue(s: string): string;
  bold(s: string): string;
  dim(s: string): string;
}

const noopColors: ColorFns = {
  red: (s) => s,
  yellow: (s) => s,
  blue: (s) => s,
  bold: (s) => s,
  dim: (s) => s,
};

export class TextReporter implements Reporter {
  private readonly c: ColorFns;

  constructor(opts: TextReporterOptions = {}) {
    const useColor = opts.color ?? Boolean(process.stdout.isTTY);
    this.c = useColor ? pc : noopColors;
  }

  format(diagnostics: Diagnostic[], summary: ReporterSummary): string {
    const c = this.c;
    if (diagnostics.length === 0) {
      return `${c.dim("✓ 0 problems")}\n`;
    }
    const lines: string[] = [];
    for (const d of diagnostics) {
      const filePath = d.filePath ?? "<stdin>";
      const sev =
        d.severity === "error"
          ? c.red(d.severity)
          : d.severity === "warning"
            ? c.yellow(d.severity)
            : c.blue(d.severity);
      lines.push(
        `${c.bold(filePath)}:${d.line}:${d.column}  ${sev}  ${d.ruleId}  ${d.message}`
      );
      if (d.aiSuggestion) {
        lines.push(`  ${c.dim("→ Suggestion:")} ${d.aiSuggestion}`);
      }
    }
    lines.push("");
    lines.push(
      `${c.bold("✖")} ${summary.errors} error(s), ${summary.warnings} warning(s)`
    );
    return lines.join("\n") + "\n";
  }
}
