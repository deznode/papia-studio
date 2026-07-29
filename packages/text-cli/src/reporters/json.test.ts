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

const makeSummary = (
  overrides: Partial<ReporterSummary> = {}
): ReporterSummary => ({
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
    const out = reporter.format(
      [],
      makeSummary({ files: 2, errors: 3, warnings: 4 })
    );
    const summaryKeys = Object.keys(JSON.parse(out).summary);
    expect(summaryKeys).toEqual(["files", "errors", "warnings"]);
  });

  it("renders filePath null for stdin", () => {
    const out = reporter.format(
      [makeDiag({ filePath: null })],
      makeSummary({ errors: 1 })
    );
    expect(JSON.parse(out).diagnostics[0].filePath).toBeNull();
  });
});

describe("JsonReporter with editor options", () => {
  const workspaceRoot = "/Users/me/proj";
  const diag = (overrides: Partial<Diagnostic> = {}): Diagnostic => ({
    ruleId: "ALUPEC_CHAR_CEDILLA",
    severity: "error",
    message: "Use 's' instead of 'ç'",
    filePath: "/Users/me/proj/drafts/microlearn/index.md",
    line: 12,
    column: 4,
    ...overrides,
  });

  it("omits 'editors' entirely when no editor flags are set (existing schema preserved)", () => {
    const out = new JsonReporter().format([diag()], makeSummary({ errors: 1 }));
    const parsed = JSON.parse(out);
    expect(parsed.diagnostics[0]).not.toHaveProperty("editors");
  });

  it("attaches editors.skrebe when editors=['skrebe']", () => {
    const out = new JsonReporter({ workspaceRoot, editors: ["skrebe"] }).format(
      [diag()],
      makeSummary({ errors: 1 })
    );
    const d = JSON.parse(out).diagnostics[0];
    expect(d.editors.skrebe).toContain("/editor/index");
    expect(d.editors.skrebe).toContain("file=drafts%2Fmicrolearn%2Findex.md");
  });

  it("attaches all named editors when editors=['skrebe','vscode','finder']", () => {
    const out = new JsonReporter({
      workspaceRoot,
      editors: ["skrebe", "vscode", "finder"],
    }).format([diag()], makeSummary({ errors: 1 }));
    const d = JSON.parse(out).diagnostics[0];
    expect(d.editors.skrebe).toMatch(/^http:\/\/localhost:3001\/editor\//);
    expect(d.editors.vscode).toMatch(/^vscode:\/\/file/);
    expect(d.editors.finder).toMatch(/^file:\/\//);
  });

  it("attaches custom[] for templates", () => {
    const out = new JsonReporter({
      workspaceRoot,
      templates: ["zed://file/{absPath:raw}:{line}:{col}"],
    }).format([diag()], makeSummary({ errors: 1 }));
    const d = JSON.parse(out).diagnostics[0];
    expect(d.editors.custom).toEqual([
      "zed://file//Users/me/proj/drafts/microlearn/index.md:12:4",
    ]);
  });

  it("respects --skrebe-host override", () => {
    const out = new JsonReporter({
      workspaceRoot,
      editors: ["skrebe"],
      skrebeHost: "https://skrebe.example.com",
    }).format([diag()], makeSummary({ errors: 1 }));
    const d = JSON.parse(out).diagnostics[0];
    expect(d.editors.skrebe).toMatch(
      /^https:\/\/skrebe\.example\.com\/editor\//
    );
  });

  it("omits editors for stdin diagnostics even when editor flags are set", () => {
    const out = new JsonReporter({
      workspaceRoot,
      editors: ["skrebe", "vscode", "finder"],
    }).format([diag({ filePath: null })], makeSummary({ errors: 1 }));
    const d = JSON.parse(out).diagnostics[0];
    expect(d).not.toHaveProperty("editors");
  });

  it("preserves diagnostic field order with 'editors' appended at end", () => {
    const out = new JsonReporter({ workspaceRoot, editors: ["skrebe"] }).format(
      [diag()],
      makeSummary({ errors: 1 })
    );
    const keys = Object.keys(JSON.parse(out).diagnostics[0]);
    expect(keys[keys.length - 1]).toBe("editors");
  });
});
