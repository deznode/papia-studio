import { describe, it, expect } from "vitest";
import { renderDiffMarkdown } from "./diff";
import type { BaselineDiff, EvalSummary } from "./types";

const summary: EvalSummary = {
  schemaVersion: "1",
  generatedAt: "2026-04-27T12:00:00.000Z",
  commit: "abc123",
  branch: "main",
  model: "gemini-2.5-flash",
  totalPairs: 18,
  passCount: 16,
  failCount: 2,
  pairs: [],
};

describe("renderDiffMarkdown", () => {
  it("renders header metadata from the summary", () => {
    const diff: BaselineDiff = {
      newlyPassing: [],
      newlyFailing: [],
      alupecRegressions: [],
      hasRegressions: false,
    };
    const md = renderDiffMarkdown(diff, summary);
    expect(md).toContain("# Eval regression report");
    expect(md).toContain("`gemini-2.5-flash`");
    expect(md).toContain("abc123");
    expect(md).toContain("main");
    expect(md).toContain("16/18");
    expect(md).toContain("no regressions");
  });

  it("lists newly failing and ALUPEC regressions in dedicated sections", () => {
    const diff: BaselineDiff = {
      newlyPassing: ["gp-002"],
      newlyFailing: ["gp-001"],
      alupecRegressions: [{ id: "gp-003", before: 95, after: 88, delta: -7 }],
      hasRegressions: true,
    };
    const md = renderDiffMarkdown(diff, summary);
    expect(md).toContain("Newly failing (1)");
    expect(md).toContain("- gp-001");
    expect(md).toContain("Newly passing (1)");
    expect(md).toContain("- gp-002");
    expect(md).toContain("ALUPEC regressions");
    expect(md).toContain("| gp-003 | 95 | 88 | -7 |");
    expect(md).toContain("REGRESSIONS DETECTED");
  });

  it("renders empty placeholders when sections are empty", () => {
    const diff: BaselineDiff = {
      newlyPassing: [],
      newlyFailing: [],
      alupecRegressions: [],
      hasRegressions: false,
    };
    const md = renderDiffMarkdown(diff, summary);
    expect((md.match(/_none_/g) ?? []).length).toBe(3);
  });
});
