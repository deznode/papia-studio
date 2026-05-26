import { describe, it, expect } from "vitest";
import { KrioluReporter } from "./kriolu.js";
import type { Diagnostic } from "../core/diagnostic.js";

const workspaceRoot = "/Users/me/proj";
const generatedAt = new Date("2026-05-25T12:00:00.000Z");

const errorDiag: Diagnostic = {
  ruleId: "CALQUE_MAS",
  severity: "error",
  message: "Portuguese calque `mas`",
  filePath: "/Users/me/proj/drafts/intro.kea",
  line: 4,
  column: 11,
};
const warnDiag: Diagnostic = {
  ruleId: "J_TO_DJ_RULE",
  severity: "warning",
  message: "Consider `dj` digraph",
  filePath: "/Users/me/proj/drafts/intro.kea",
  line: 6,
  column: 2,
};
const infoDiag: Diagnostic = {
  ruleId: "ALUPEC_FUNC_AND_NP_NUDGE",
  severity: "info",
  message: "NP coordination — consider `ku`",
  filePath: "/Users/me/proj/drafts/intro.kea",
  line: 8,
  column: 3,
};

describe("KrioluReporter", () => {
  it("emits the canonical header with deterministic timestamp + version", () => {
    const out = new KrioluReporter({
      workspaceRoot,
      generatedAt,
      papiaVersion: "0.2.0",
    }).format([errorDiag], { files: 1, errors: 1, warnings: 0 });
    expect(out).toContain("# Kriolu Proofread Report");
    expect(out).toContain("**Generated:** 2026-05-25T12:00:00.000Z");
    expect(out).toContain("**Papia version:** 0.2.0");
    expect(out).toContain("**Errors:** 1");
    expect(out).toContain("**Warnings:** 0");
    expect(out).toContain("**Files linted:** 1");
  });

  it("omits the Papia version line when not provided", () => {
    const out = new KrioluReporter({ workspaceRoot, generatedAt }).format(
      [errorDiag],
      { files: 1, errors: 1, warnings: 0 }
    );
    expect(out).not.toContain("**Papia version:**");
  });

  it("renders Errors before Warnings within a file section", () => {
    const out = new KrioluReporter({ workspaceRoot, generatedAt }).format(
      [warnDiag, errorDiag],
      { files: 1, errors: 1, warnings: 1 }
    );
    expect(out).toContain("## drafts/intro.kea");
    expect(out).toContain("### Errors (1)");
    expect(out).toContain("### Warnings (1)");
    expect(out).toContain(
      "- **[CALQUE_MAS]** Portuguese calque `mas` — `4:11`"
    );
    expect(out.indexOf("### Errors")).toBeLessThan(out.indexOf("### Warnings"));
  });

  it("emits editor links in canonical VSCode | Finder | Skrebe order", () => {
    const out = new KrioluReporter({
      workspaceRoot,
      generatedAt,
      editors: ["skrebe", "vscode", "finder"],
    }).format([errorDiag], { files: 1, errors: 1, warnings: 0 });
    const line = out.split("\n").find((l) => l.startsWith("- **[CALQUE_MAS]"))!;
    expect(line).toMatch(
      /\[VSCode\]\(.*\) \| \[Finder\]\(.*\) \| \[Skrebe\]\(.*\)$/
    );
  });

  it("emits the clean-run sentinel when there are no violations", () => {
    const out = new KrioluReporter({ workspaceRoot, generatedAt }).format([], {
      files: 1,
      errors: 0,
      warnings: 0,
    });
    expect(out).toContain("✅ No ALUPEC violations found in 1 file(s).");
    expect(out).not.toContain("## ");
  });

  it("emits the no-files sentinel when nothing was linted", () => {
    const out = new KrioluReporter({ workspaceRoot, generatedAt }).format([], {
      files: 0,
      errors: 0,
      warnings: 0,
    });
    expect(out).toContain("No kea drafts found to lint.");
  });

  it("renders info-only runs instead of the clean-run sentinel", () => {
    // `computeSummary` does not count `info`, so summary shows 0/0 — the
    // reporter must still render the diagnostics rather than reporting clean.
    const out = new KrioluReporter({ workspaceRoot, generatedAt }).format(
      [infoDiag],
      { files: 1, errors: 0, warnings: 0 }
    );
    expect(out).not.toContain("✅ No ALUPEC violations found");
    expect(out).toContain("**Info:** 1");
    expect(out).toContain("### Info (1)");
    expect(out).toContain("- **[ALUPEC_FUNC_AND_NP_NUDGE]**");
  });

  it("keeps info out of the Warnings bucket so counts match the header", () => {
    const out = new KrioluReporter({ workspaceRoot, generatedAt }).format(
      [errorDiag, warnDiag, infoDiag],
      { files: 1, errors: 1, warnings: 1 }
    );
    expect(out).toContain("**Warnings:** 1");
    expect(out).toContain("**Info:** 1");
    expect(out).toContain("### Warnings (1)");
    expect(out).toContain("### Info (1)");
    // Ordering within the file section: Errors → Warnings → Info.
    expect(out.indexOf("### Warnings")).toBeLessThan(out.indexOf("### Info"));
  });

  it("omits the Info header line when there are no info diagnostics", () => {
    const out = new KrioluReporter({ workspaceRoot, generatedAt }).format(
      [errorDiag],
      { files: 1, errors: 1, warnings: 0 }
    );
    expect(out).not.toContain("**Info:**");
  });
});
