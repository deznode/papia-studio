import { describe, expect, it } from "vitest";
import type { Diagnostic, ReporterSummary } from "../core/diagnostic.js";
import { JsonReporter } from "./json.js";

const reporter = new JsonReporter();

const makeDiag = (overrides: Partial<Diagnostic> = {}): Diagnostic => ({
  ruleId: "ALUPEC_FORBIDDEN_CEDILLA",
  severity: "error",
  message: "Cedilla forbidden in ALUPEC",
  filePath: "/tmp/foo.md",
  line: 1,
  column: 5,
  ...overrides,
});

const makeSummary = (overrides: Partial<ReporterSummary> = {}): ReporterSummary => ({
  files: 1,
  errors: 0,
  warnings: 0,
  ...overrides,
});

describe("JsonReporter", () => {
  it("emits empty diagnostics array and zeroed summary", () => {
    const out = reporter.format([], makeSummary());
    expect(out).toMatchSnapshot();
    expect(JSON.parse(out)).toEqual({
      diagnostics: [],
      summary: { files: 1, errors: 0, warnings: 0 },
    });
  });

  it("emits a single diagnostic", () => {
    const out = reporter.format([makeDiag()], makeSummary({ errors: 1 }));
    expect(out).toMatchSnapshot();
  });

  it("preserves stable top-level key ordering", () => {
    const out = reporter.format([makeDiag()], makeSummary({ errors: 1 }));
    const keys = Object.keys(JSON.parse(out));
    expect(keys).toEqual(["diagnostics", "summary"]);
  });

  it("preserves summary key order", () => {
    const out = reporter.format([], makeSummary({ files: 2, errors: 3, warnings: 4 }));
    const summaryKeys = Object.keys(JSON.parse(out).summary);
    expect(summaryKeys).toEqual(["files", "errors", "warnings"]);
  });

  it("renders filePath null for stdin", () => {
    const out = reporter.format(
      [makeDiag({ filePath: null })],
      makeSummary({ errors: 1 }),
    );
    expect(JSON.parse(out).diagnostics[0].filePath).toBeNull();
  });
});
