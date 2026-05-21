import { describe, it, expect } from "vitest";
import * as vscode from "vscode";
import type { Annotation } from "@papia/text-core";
import {
  toLinterDiagnostics,
  toDiagnosticsForRegion,
  type AlupecDiagnostic,
} from "../diagnostic-adapter.js";
import type { Region } from "../markdown-parser.js";

function makeAnnotation(overrides: Partial<Annotation> = {}): Annotation {
  return {
    id: overrides.id ?? "a1",
    type: "alupec",
    severity: "error",
    range: { side: "target", start: 0, end: 3 },
    message: "forbidden char",
    rule_id: "ALUPEC_CHAR_CEDILLA",
    data: { found: "ç", expected: "s" },
    createdAt: "2026-05-02T00:00:00.000Z",
    ...overrides,
  } as Annotation;
}

describe("toDiagnosticsForRegion", () => {
  const documentText = "line one\nline two has mas in it\nline three";
  const region: Region = {
    text: "line two has mas in it",
    startOffset: documentText.indexOf("line two"),
    endOffset:
      documentText.indexOf("line two") + "line two has mas in it".length,
  };

  it("returns [] for empty annotation list", () => {
    expect(toDiagnosticsForRegion([], documentText, region)).toEqual([]);
  });

  it("produces a single diagnostic with absolute document position", () => {
    const localStart = "line two has ".length;
    const annotation = makeAnnotation({
      severity: "warning",
      message: "mas → ma calque",
      rule_id: "ALUPEC_CALQUE_MAS",
      range: { side: "target", start: localStart, end: localStart + 3 },
      data: { found: "mas", expected: "ma" },
    });

    const diags = toDiagnosticsForRegion([annotation], documentText, region);
    expect(diags).toHaveLength(1);

    const d = diags[0]!;
    expect(d.message).toBe("mas → ma calque");
    expect(d.code).toBe("ALUPEC_CALQUE_MAS");
    expect(d.source).toBe("alupec");
    expect(d.severity).toBe(vscode.DiagnosticSeverity.Warning);
    // Range maps to line 1 (0-indexed)
    expect(d.range.start.line).toBe(1);
    expect(d.range.start.character).toBe("line two has ".length);
    expect(d.range.end.line).toBe(1);
    expect(d.range.end.character).toBe("line two has mas".length);
    expect(d.alupecAnnotation).toBe(annotation);
  });

  it("promotes warnings to errors when treatWarningsAsErrors is true", () => {
    const ann = makeAnnotation({
      severity: "warning",
      range: { side: "target", start: 0, end: 4 },
    });
    const [d] = toDiagnosticsForRegion([ann], documentText, region, {
      treatWarningsAsErrors: true,
    });
    expect(d!.severity).toBe(vscode.DiagnosticSeverity.Error);
  });

  it('maps "info" severity annotations to Information', () => {
    const ann = makeAnnotation({
      severity: "info",
      range: { side: "target", start: 0, end: 4 },
    });
    const [d] = toDiagnosticsForRegion([ann], documentText, region);
    expect(d!.severity).toBe(vscode.DiagnosticSeverity.Information);
  });

  it("skips annotations whose range exceeds the region length", () => {
    const tooBig = makeAnnotation({
      range: { side: "target", start: 0, end: 999 },
    });
    expect(toDiagnosticsForRegion([tooBig], documentText, region)).toEqual([]);
  });

  it("skips annotations with inverted range (start > end)", () => {
    const inverted = makeAnnotation({
      range: { side: "target", start: 5, end: 1 },
    });
    expect(toDiagnosticsForRegion([inverted], documentText, region)).toEqual(
      []
    );
  });
});

describe("toLinterDiagnostics (multi-region)", () => {
  const documentText = "before\n\n```\ncode\n```\n\nafter mas here";
  const regions: Region[] = [
    { text: "before", startOffset: 0, endOffset: 6 },
    {
      text: "after mas here",
      startOffset: documentText.indexOf("after"),
      endOffset: documentText.indexOf("after") + "after mas here".length,
    },
  ];

  it("matches an annotation against the first region that can contain it", () => {
    const annotation = makeAnnotation({
      range: { side: "target", start: 0, end: 6 },
    });
    const diags = toLinterDiagnostics([annotation], documentText, regions);
    expect(diags).toHaveLength(1);
    // First region has length 6 — annotation fits exactly. Mapped to start of doc.
    expect(diags[0]!.range.start.line).toBe(0);
    expect(diags[0]!.range.start.character).toBe(0);
  });

  it("returns [] when no region can contain the annotation", () => {
    const tooBig = makeAnnotation({
      range: { side: "target", start: 0, end: 9999 },
    });
    expect(toLinterDiagnostics([tooBig], documentText, regions)).toEqual([]);
  });

  it("empty annotations short-circuits", () => {
    expect(toLinterDiagnostics([], documentText, regions)).toEqual([]);
  });
});

describe("alupecAnnotation stash", () => {
  it("exposes the original Annotation on the diagnostic for later retrieval", () => {
    const text = "plain prose";
    const region: Region = { text, startOffset: 0, endOffset: text.length };
    const annotation = makeAnnotation({
      range: { side: "target", start: 0, end: 5 },
      data: { found: "plain", expected: "plein" },
    });
    const [d] = toDiagnosticsForRegion([annotation], text, region) as [
      AlupecDiagnostic,
    ];
    expect(d.alupecAnnotation).toBe(annotation);
    expect(d.alupecAnnotation?.data?.expected).toBe("plein");
  });
});
