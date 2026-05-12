import { describe, it, expect } from "vitest";
import { parseSkrebeEditorUrl } from "./parse.js";

describe("parseSkrebeEditorUrl", () => {
  describe("full URL", () => {
    it("parses a root-level URL with ?file=", () => {
      const url =
        "http://localhost:3001/editor/cheatsheet?file=cheatsheet.md";
      expect(parseSkrebeEditorUrl(url)).toEqual({
        basename: "cheatsheet",
        filePath: "cheatsheet.md",
      });
    });

    it("parses a nested URL with ?file=", () => {
      const url =
        "http://localhost:3001/editor/index?file=drafts%2Fmicrolearn%2Findex.md";
      expect(parseSkrebeEditorUrl(url)).toEqual({
        basename: "index",
        filePath: "drafts/microlearn/index.md",
      });
    });

    it("returns undefined filePath when ?file= is absent", () => {
      expect(
        parseSkrebeEditorUrl("http://localhost:3001/editor/cheatsheet")
      ).toEqual({
        basename: "cheatsheet",
      });
    });

    it("returns undefined filePath when ?file= is empty", () => {
      expect(
        parseSkrebeEditorUrl("http://localhost:3001/editor/cheatsheet?file=")
      ).toEqual({
        basename: "cheatsheet",
      });
    });

    it("trims whitespace in the decoded filePath", () => {
      expect(
        parseSkrebeEditorUrl(
          "http://localhost:3001/editor/x?file=%20%20drafts%2Fa.md%20"
        )
      ).toEqual({
        basename: "x",
        filePath: "drafts/a.md",
      });
    });

    it("decodes Unicode in the basename", () => {
      expect(
        parseSkrebeEditorUrl(
          "http://localhost:3001/editor/li%C3%A7%C3%A3o-01"
        )
      ).toEqual({ basename: "lição-01" });
    });
  });

  describe("relative form", () => {
    it("parses a path-only URL with search", () => {
      expect(
        parseSkrebeEditorUrl("/editor/index?file=drafts%2Findex.md")
      ).toEqual({
        basename: "index",
        filePath: "drafts/index.md",
      });
    });
  });

  describe("rejection", () => {
    it("rejects URLs that don't match /editor/<basename>", () => {
      expect(() =>
        parseSkrebeEditorUrl("http://localhost:3001/papia")
      ).toThrow(/editor/i);
    });

    it("rejects empty basename segment", () => {
      expect(() =>
        parseSkrebeEditorUrl("http://localhost:3001/editor/")
      ).toThrow(/basename/i);
    });

    it("rejects a whitespace-only basename segment (%20)", () => {
      expect(() =>
        parseSkrebeEditorUrl("http://localhost:3001/editor/%20")
      ).toThrow(/basename/i);
    });
  });
});
