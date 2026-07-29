import { describe, it, expect } from "vitest";
import { MarkdownReporter } from "./markdown.js";
import type { Diagnostic, ReporterSummary } from "../core/diagnostic.js";

const workspaceRoot = "/Users/me/proj";
const sampleDiagnostic: Diagnostic = {
  ruleId: "alupec/ch-to-tx",
  severity: "error",
  message: "Forbidden digraph 'ch'",
  filePath: "/Users/me/proj/drafts/microlearn/index.md",
  line: 12,
  column: 4,
};
const summary: ReporterSummary = { files: 1, errors: 1, warnings: 0 };

describe("MarkdownReporter", () => {
  it("emits a file section + finding row", () => {
    const out = new MarkdownReporter({ workspaceRoot }).format(
      [sampleDiagnostic],
      summary
    );
    expect(out).toContain("## drafts/microlearn/index.md");
    expect(out).toContain("alupec/ch-to-tx");
    expect(out).toContain("Forbidden digraph 'ch'");
  });

  it("emits a Skrebe link when editors includes 'skrebe'", () => {
    const out = new MarkdownReporter({
      workspaceRoot,
      editors: ["skrebe"],
    }).format([sampleDiagnostic], summary);
    expect(out).toContain("/editor/index");
    expect(out).toContain("file=drafts%2Fmicrolearn%2Findex.md");
  });

  it("emits multiple editor links per finding", () => {
    const out = new MarkdownReporter({
      workspaceRoot,
      editors: ["skrebe", "vscode", "finder"],
    }).format([sampleDiagnostic], summary);
    expect(out).toContain("[Skrebe](");
    expect(out).toContain("[VSCode](vscode://file");
    expect(out).toContain("[Finder](file://");
  });

  it("emits template-driven links via templates", () => {
    const out = new MarkdownReporter({
      workspaceRoot,
      templates: ["zed://file/{absPath:raw}:{line}:{col}"],
    }).format([sampleDiagnostic], summary);
    expect(out).toContain(
      "zed://file//Users/me/proj/drafts/microlearn/index.md:12:4"
    );
  });

  it("omits the link section entirely when no editors and no templates", () => {
    const out = new MarkdownReporter({ workspaceRoot }).format(
      [sampleDiagnostic],
      summary
    );
    expect(out).not.toContain("vscode://");
    expect(out).not.toContain("file://");
    expect(out).not.toContain("/editor/");
  });

  it("groups multiple diagnostics under a single file header", () => {
    const second: Diagnostic = {
      ...sampleDiagnostic,
      line: 20,
      message: "Another finding",
    };
    const out = new MarkdownReporter({ workspaceRoot }).format(
      [sampleDiagnostic, second],
      summary
    );
    // Only one file heading
    expect(out.match(/## drafts\/microlearn\/index\.md/g)?.length).toBe(1);
    expect(out).toContain("Another finding");
  });
});
