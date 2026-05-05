import type { Annotation } from "@papia/text-core";

export interface DiagnosticFix {
  text: string;
  range: [number, number];
}

export interface Diagnostic {
  ruleId: string;
  severity: "error" | "warning" | "info";
  message: string;
  filePath: string | null;
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  fix?: DiagnosticFix;
  url?: string;
  /** AI-generated replacement suggestion. Set by `papia suggest`. */
  aiSuggestion?: string;
}

export interface ReporterSummary {
  files: number;
  errors: number;
  warnings: number;
}

export function computeSummary(
  diagnostics: Diagnostic[],
  fileCount: number,
): ReporterSummary {
  let errors = 0;
  let warnings = 0;
  for (const d of diagnostics) {
    if (d.severity === "error") errors++;
    else if (d.severity === "warning") warnings++;
  }
  return { files: fileCount, errors, warnings };
}

/**
 * Convert a 0-indexed byte/char offset into a 1-indexed line/column pair.
 * Lines counted by `\n`; column is the offset since the last newline + 1.
 */
export function offsetToLineCol(
  source: string,
  offset: number,
): { line: number; column: number } {
  const safeOffset = Math.max(0, Math.min(offset, source.length));
  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < safeOffset; i++) {
    if (source.charCodeAt(i) === 10) {
      line++;
      lastNewline = i;
    }
  }
  const column = safeOffset - lastNewline;
  return { line, column };
}

/**
 * Map a text-core `Annotation` (output of `ALUPECLinter.lint`) to the CLI's
 * internal `Diagnostic` shape. Reporters consume `Diagnostic`, never `Annotation`.
 */
export function fromLinterMatch(
  annotation: Annotation,
  filePath: string | null,
  sourceText: string,
): Diagnostic {
  const start = offsetToLineCol(sourceText, annotation.range.start);
  const end = offsetToLineCol(sourceText, annotation.range.end);
  const expected = annotation.data?.expected;
  const found = annotation.data?.found;

  const diagnostic: Diagnostic = {
    ruleId: annotation.rule_id ?? annotation.type,
    severity: annotation.severity,
    message: annotation.message,
    filePath,
    line: start.line,
    column: start.column,
    endLine: end.line,
    endColumn: end.column,
  };

  if (typeof expected === "string" && typeof found === "string") {
    diagnostic.fix = {
      text: expected,
      range: [annotation.range.start, annotation.range.end],
    };
  }

  return diagnostic;
}
