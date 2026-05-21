import * as vscode from "vscode";
import type { Annotation } from "@papia/text-core";
import { mapCharOffsetToLineCol, type Region } from "./markdown-parser.js";

/**
 * A diagnostic produced by the ALUPEC adapter. The original `Annotation` from
 * `@papia/text-core` is stashed on the diagnostic so the code-action provider
 * (T-15) can recover the rule context (rule_id, found, expected, …) without
 * re-running the linter.
 */
export interface AlupecDiagnostic extends vscode.Diagnostic {
  alupecAnnotation?: Annotation;
}

export interface ToDiagnosticsOptions {
  /** Promote `severity: 'warning'` annotations to `Error`. */
  treatWarningsAsErrors?: boolean;
}

/**
 * Convert linter `Annotation`s — whose offsets are RELATIVE to the region they
 * came from — into `vscode.Diagnostic[]` with absolute document positions.
 *
 * Each annotation belongs to the region whose offsets contain it. Region order
 * is preserved; annotations that fall outside every region are dropped silently
 * (they cannot be mapped, and the linter shouldn't have produced them anyway).
 */
export function toLinterDiagnostics(
  annotations: Annotation[],
  documentText: string,
  regions: Region[],
  options: ToDiagnosticsOptions = {}
): AlupecDiagnostic[] {
  if (annotations.length === 0) return [];

  const diagnostics: AlupecDiagnostic[] = [];

  for (const annotation of annotations) {
    const region = findContainingRegion(regions, annotation);
    if (!region) continue;

    const absStart = region.startOffset + annotation.range.start;
    const absEnd = region.startOffset + annotation.range.end;

    const startPos = mapCharOffsetToLineCol(documentText, absStart);
    const endPos = mapCharOffsetToLineCol(documentText, absEnd);

    const range = new vscode.Range(
      new vscode.Position(startPos.line, startPos.character),
      new vscode.Position(endPos.line, endPos.character)
    );

    const severity = severityFor(
      annotation.severity,
      options.treatWarningsAsErrors ?? false
    );
    const diagnostic = new vscode.Diagnostic(
      range,
      annotation.message,
      severity
    ) as AlupecDiagnostic;
    diagnostic.code = annotation.rule_id;
    diagnostic.source = "alupec";
    diagnostic.alupecAnnotation = annotation;

    diagnostics.push(diagnostic);
  }

  return diagnostics;
}

function findContainingRegion(
  regions: Region[],
  annotation: Annotation
): Region | undefined {
  // Annotations carry region-local offsets. We need to identify which region
  // produced each one. The convention adopted by the lint pipeline (T-14) is
  // that regions are linted in order and each annotation's offsets are
  // local to its source region. To make adapter usage robust when the caller
  // passes a flat annotation list, we associate by the region whose length
  // can contain the annotation range — preferring earlier regions on tie.
  for (const region of regions) {
    const regionLength = region.endOffset - region.startOffset;
    if (
      annotation.range.start >= 0 &&
      annotation.range.end <= regionLength &&
      annotation.range.start <= annotation.range.end
    ) {
      // Heuristic: pick the first region that could contain it. The lint loop
      // in lint-active.ts pairs each Annotation[] batch with a single region,
      // so the public `toDiagnosticsForRegion` helper below avoids ambiguity.
      return region;
    }
  }
  return undefined;
}

/**
 * Convenience: convert annotations from a SINGLE region. Preferred entry point
 * for the lint pipeline because it avoids the multi-region heuristic in
 * `toLinterDiagnostics`.
 */
export function toDiagnosticsForRegion(
  annotations: Annotation[],
  documentText: string,
  region: Region,
  options: ToDiagnosticsOptions = {}
): AlupecDiagnostic[] {
  return toLinterDiagnostics(annotations, documentText, [region], options);
}

/**
 * Convert annotations whose offsets are ABSOLUTE positions into the document
 * (not region-local). Used for document-scoped ALUPEC rules that run once
 * over the full text rather than per region.
 */
export function toDiagnosticsAbsolute(
  annotations: Annotation[],
  documentText: string,
  options: ToDiagnosticsOptions = {}
): AlupecDiagnostic[] {
  if (annotations.length === 0) return [];

  const diagnostics: AlupecDiagnostic[] = [];
  for (const annotation of annotations) {
    const startPos = mapCharOffsetToLineCol(
      documentText,
      annotation.range.start
    );
    const endPos = mapCharOffsetToLineCol(documentText, annotation.range.end);

    const range = new vscode.Range(
      new vscode.Position(startPos.line, startPos.character),
      new vscode.Position(endPos.line, endPos.character)
    );

    const severity = severityFor(
      annotation.severity,
      options.treatWarningsAsErrors ?? false
    );
    const diagnostic = new vscode.Diagnostic(
      range,
      annotation.message,
      severity
    ) as AlupecDiagnostic;
    diagnostic.code = annotation.rule_id;
    diagnostic.source = "alupec";
    diagnostic.alupecAnnotation = annotation;

    diagnostics.push(diagnostic);
  }
  return diagnostics;
}

function severityFor(
  severity: Annotation["severity"],
  treatWarningsAsErrors: boolean
): vscode.DiagnosticSeverity {
  if (severity === "error") return vscode.DiagnosticSeverity.Error;
  if (severity === "warning") {
    return treatWarningsAsErrors
      ? vscode.DiagnosticSeverity.Error
      : vscode.DiagnosticSeverity.Warning;
  }
  return vscode.DiagnosticSeverity.Information;
}
