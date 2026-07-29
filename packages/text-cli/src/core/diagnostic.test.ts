import { describe, it, expect } from "vitest";
import type { Annotation } from "@papia/text-core";
import {
  computeSummary,
  fromLinterMatch,
  offsetToLineCol,
  type Diagnostic,
} from "./diagnostic.js";

const baseAnnotation = (overrides: Partial<Annotation> = {}): Annotation => ({
  id: "anno-1",
  type: "alupec",
  severity: "error",
  range: { side: "target", start: 0, end: 1 },
  message: "Cedilla forbidden",
  rule_id: "ALUPEC_FORBIDDEN_CEDILLA",
  data: { found: "ç", expected: "s" },
  createdAt: "2026-05-05T00:00:00.000Z",
  ...overrides,
});

describe("offsetToLineCol", () => {
  it("returns line=1 column=1 for offset 0", () => {
    expect(offsetToLineCol("hello", 0)).toEqual({ line: 1, column: 1 });
  });

  it("derives column on first line", () => {
    expect(offsetToLineCol("hello", 3)).toEqual({ line: 1, column: 4 });
  });

  it("counts newlines for line number", () => {
    expect(offsetToLineCol("a\nbc\nd", 5)).toEqual({ line: 3, column: 1 });
  });

  it("handles offset at end of source", () => {
    const text = "abc\ndef";
    expect(offsetToLineCol(text, text.length)).toEqual({ line: 2, column: 4 });
  });

  it("clamps negative or oversize offsets", () => {
    expect(offsetToLineCol("abc", -5)).toEqual({ line: 1, column: 1 });
    expect(offsetToLineCol("abc", 999)).toEqual({ line: 1, column: 4 });
  });
});

describe("computeSummary", () => {
  it("counts errors and warnings; ignores info", () => {
    const diags: Diagnostic[] = [
      {
        ruleId: "r1",
        severity: "error",
        message: "",
        filePath: null,
        line: 1,
        column: 1,
      },
      {
        ruleId: "r2",
        severity: "warning",
        message: "",
        filePath: null,
        line: 1,
        column: 1,
      },
      {
        ruleId: "r3",
        severity: "warning",
        message: "",
        filePath: null,
        line: 1,
        column: 1,
      },
      {
        ruleId: "r4",
        severity: "info",
        message: "",
        filePath: null,
        line: 1,
        column: 1,
      },
    ];
    expect(computeSummary(diags, 1)).toEqual({
      files: 1,
      errors: 1,
      warnings: 2,
    });
  });

  it("returns zeros for empty diagnostics", () => {
    expect(computeSummary([], 0)).toEqual({ files: 0, errors: 0, warnings: 0 });
  });

  it("respects fileCount independent of diagnostic count", () => {
    expect(computeSummary([], 5)).toEqual({ files: 5, errors: 0, warnings: 0 });
  });
});

describe("fromLinterMatch", () => {
  it("maps an error annotation with fix data", () => {
    const text = "abc ç xyz";
    const anno = baseAnnotation({
      range: { side: "target", start: 4, end: 5 },
    });
    const diag = fromLinterMatch(anno, "/tmp/foo.md", text);
    expect(diag).toMatchObject({
      ruleId: "ALUPEC_FORBIDDEN_CEDILLA",
      severity: "error",
      message: "Cedilla forbidden",
      filePath: "/tmp/foo.md",
      line: 1,
      column: 5,
      endLine: 1,
      endColumn: 6,
      fix: { text: "s", range: [4, 5] },
    });
  });

  it("maps a warning annotation without fix when expected is missing", () => {
    const text = "alpha beta";
    const anno = baseAnnotation({
      severity: "warning",
      range: { side: "target", start: 6, end: 10 },
      data: { found: "beta" },
    });
    const diag = fromLinterMatch(anno, "/tmp/foo.md", text);
    expect(diag.severity).toBe("warning");
    expect(diag.fix).toBeUndefined();
  });

  it("uses null filePath for stdin", () => {
    const text = "ç";
    const diag = fromLinterMatch(baseAnnotation(), null, text);
    expect(diag.filePath).toBeNull();
  });

  it("derives line and column from offsets across multiple lines", () => {
    const text = "line1\nline2\nlinhaç3";
    const cIndex = text.indexOf("ç");
    const anno = baseAnnotation({
      range: { side: "target", start: cIndex, end: cIndex + 1 },
    });
    const diag = fromLinterMatch(anno, null, text);
    expect(diag.line).toBe(3);
    expect(diag.column).toBe(6);
  });

  it("falls back to annotation type when rule_id absent", () => {
    const anno = baseAnnotation();
    delete (anno as { rule_id?: string }).rule_id;
    const diag = fromLinterMatch(anno, null, "");
    expect(diag.ruleId).toBe("alupec");
  });
});
