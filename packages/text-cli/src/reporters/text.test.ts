import { describe, expect, it } from "vitest";
import type { Diagnostic, ReporterSummary } from "../core/diagnostic.js";
import { TextReporter } from "./text.js";

const makeDiag = (overrides: Partial<Diagnostic> = {}): Diagnostic => ({
  ruleId: "ALUPEC_FORBIDDEN_CEDILLA",
  severity: "error",
  message: "Cedilla forbidden in ALUPEC",
  filePath: "/tmp/foo.md",
  line: 1,
  column: 5,
  ...overrides,
});

const makeSummary = (
  overrides: Partial<ReporterSummary> = {}
): ReporterSummary => ({
  files: 1,
  errors: 0,
  warnings: 0,
  ...overrides,
});

// eslint-disable-next-line no-control-regex
const ANSI_ESCAPE = /\x1b\[/;

describe("TextReporter (color disabled)", () => {
  const reporter = new TextReporter({ color: false });

  it("formats zero diagnostics as a clean message", () => {
    expect(
      reporter.format([], makeSummary({ errors: 0, warnings: 0 }))
    ).toMatchSnapshot();
  });

  it("formats one error", () => {
    expect(
      reporter.format([makeDiag()], makeSummary({ errors: 1 }))
    ).toMatchSnapshot();
  });

  it("formats a mix of error and warning", () => {
    const diags = [
      makeDiag({ severity: "error", ruleId: "rule-a" }),
      makeDiag({
        severity: "warning",
        ruleId: "rule-b",
        line: 3,
        column: 12,
        message: "Possibly portuguese calque",
      }),
    ];
    expect(
      reporter.format(diags, makeSummary({ errors: 1, warnings: 1 }))
    ).toMatchSnapshot();
  });

  it("renders <stdin> when filePath is null", () => {
    const diag = makeDiag({ filePath: null });
    expect(
      reporter.format([diag], makeSummary({ errors: 1 }))
    ).toMatchSnapshot();
  });

  it("emits no ANSI escapes when color disabled", () => {
    const out = reporter.format([makeDiag()], makeSummary({ errors: 1 }));
    expect(ANSI_ESCAPE.test(out)).toBe(false);
  });
});

describe("TextReporter (default isTTY detection)", () => {
  it("disables color when process.stdout.isTTY is false", () => {
    const original = process.stdout.isTTY;
    Object.defineProperty(process.stdout, "isTTY", {
      configurable: true,
      value: false,
    });
    try {
      const reporter = new TextReporter();
      const out = reporter.format([makeDiag()], makeSummary({ errors: 1 }));
      expect(out).toContain("ALUPEC_FORBIDDEN_CEDILLA");
      expect(ANSI_ESCAPE.test(out)).toBe(false);
    } finally {
      Object.defineProperty(process.stdout, "isTTY", {
        configurable: true,
        value: original,
      });
    }
  });
});
