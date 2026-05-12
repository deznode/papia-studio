import { describe, it, expect } from "vitest";
import { buildSkrebeEditorUrl } from "./build.js";
import { parseSkrebeEditorUrl } from "./parse.js";

describe("deep-link round-trip", () => {
  const cases: { filePath: string; basename: string }[] = [
    { filePath: "cheatsheet.md", basename: "cheatsheet" },
    {
      filePath: "drafts/microlearn/index.md",
      basename: "index",
    },
    { filePath: "lesson-01.mdx", basename: "lesson-01" },
    { filePath: "drafts/My File.md", basename: "My File" },
    { filePath: "drafts/lição-01.md", basename: "lição-01" },
    { filePath: "a/b/c/d/e.md", basename: "e" },
  ];

  for (const { filePath, basename } of cases) {
    it(`round-trips "${filePath}"`, () => {
      const url = buildSkrebeEditorUrl({ filePath });
      expect(parseSkrebeEditorUrl(url)).toEqual({ basename, filePath });
    });
  }
});
