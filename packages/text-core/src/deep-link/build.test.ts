import { describe, it, expect } from "vitest";
import { buildSkrebeEditorUrl } from "./build.js";

describe("buildSkrebeEditorUrl", () => {
  describe("happy path", () => {
    it("builds a URL with default host for a root-level file", () => {
      expect(buildSkrebeEditorUrl({ filePath: "cheatsheet.md" })).toBe(
        "http://localhost:3001/editor/cheatsheet?file=cheatsheet.md"
      );
    });

    it("builds a URL for a nested file", () => {
      expect(
        buildSkrebeEditorUrl({ filePath: "drafts/microlearn/index.md" })
      ).toBe(
        "http://localhost:3001/editor/index?file=drafts%2Fmicrolearn%2Findex.md"
      );
    });

    it("respects a custom host", () => {
      expect(
        buildSkrebeEditorUrl({
          host: "https://skrebe.example.com",
          filePath: "intro.md",
        })
      ).toBe("https://skrebe.example.com/editor/intro?file=intro.md");
    });

    it("strips a trailing slash from the host", () => {
      expect(
        buildSkrebeEditorUrl({
          host: "https://skrebe.example.com/",
          filePath: "intro.md",
        })
      ).toBe("https://skrebe.example.com/editor/intro?file=intro.md");
    });

    it("preserves .mdx extensions", () => {
      expect(buildSkrebeEditorUrl({ filePath: "lesson-01.mdx" })).toBe(
        "http://localhost:3001/editor/lesson-01?file=lesson-01.mdx"
      );
    });
  });

  describe("URL encoding", () => {
    it("encodes spaces in the basename and filePath", () => {
      expect(buildSkrebeEditorUrl({ filePath: "My File.md" })).toBe(
        "http://localhost:3001/editor/My%20File?file=My%20File.md"
      );
    });

    it("encodes Unicode in the basename and filePath", () => {
      expect(
        buildSkrebeEditorUrl({ filePath: "drafts/lição-01.md" })
      ).toBe(
        "http://localhost:3001/editor/li%C3%A7%C3%A3o-01?file=drafts%2Fli%C3%A7%C3%A3o-01.md"
      );
    });

    it("encodes slashes in the file param as %2F", () => {
      const url = buildSkrebeEditorUrl({ filePath: "a/b/c.md" });
      expect(url).toContain("file=a%2Fb%2Fc.md");
    });
  });

  describe("rejection", () => {
    it("rejects absolute paths", () => {
      expect(() =>
        buildSkrebeEditorUrl({ filePath: "/etc/passwd.md" })
      ).toThrow(/relative/i);
    });

    it("rejects parent-traversal segments", () => {
      expect(() =>
        buildSkrebeEditorUrl({ filePath: "../escape.md" })
      ).toThrow(/parent|traversal|\.\./i);
    });

    it("rejects paths with embedded '..' segments", () => {
      expect(() =>
        buildSkrebeEditorUrl({ filePath: "drafts/../escape.md" })
      ).toThrow(/parent|traversal|\.\./i);
    });

    it("rejects empty filePath", () => {
      expect(() => buildSkrebeEditorUrl({ filePath: "" })).toThrow(
        /empty/i
      );
    });

    it("rejects filePath that is only whitespace", () => {
      expect(() => buildSkrebeEditorUrl({ filePath: "   " })).toThrow(
        /empty/i
      );
    });

    it("rejects filePath whose entire name is an extension (.md)", () => {
      expect(() => buildSkrebeEditorUrl({ filePath: ".md" })).toThrow(
        /empty basename/i
      );
    });

    it("rejects filePath whose entire name is an uppercase .MDX extension", () => {
      expect(() => buildSkrebeEditorUrl({ filePath: ".MDX" })).toThrow(
        /empty basename/i
      );
    });
  });
});
