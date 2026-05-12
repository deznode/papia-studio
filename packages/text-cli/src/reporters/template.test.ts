import { describe, it, expect } from "vitest";
import { applyEditorTemplate } from "./template.js";

describe("applyEditorTemplate", () => {
  const ctx = {
    workspaceRoot: "/Users/me/proj",
    relPath: "drafts/index.md",
    absPath: "/Users/me/proj/drafts/index.md",
    line: 12,
    column: 4,
  };

  it("substitutes {absPath}, {line}, {col}", () => {
    expect(
      applyEditorTemplate("zed://file/{absPath}:{line}:{col}", ctx)
    ).toBe("zed://file/%2FUsers%2Fme%2Fproj%2Fdrafts%2Findex.md:12:4");
  });

  it("URL-encodes substitutions by default", () => {
    expect(
      applyEditorTemplate("zed://file/{absPath}", {
        ...ctx,
        absPath: "/Users/me/My Proj/a.md",
      })
    ).toBe("zed://file/%2FUsers%2Fme%2FMy%20Proj%2Fa.md");
  });

  it("supports :raw modifier to skip encoding", () => {
    expect(
      applyEditorTemplate("custom://{absPath:raw}", ctx)
    ).toBe("custom:///Users/me/proj/drafts/index.md");
  });

  it("substitutes {relPath} and {basename}", () => {
    expect(
      applyEditorTemplate("x://{relPath:raw}#{basename}", ctx)
    ).toBe("x://drafts/index.md#index");
  });

  it("leaves unknown placeholders empty (no crash)", () => {
    expect(applyEditorTemplate("x://{unknown}", ctx)).toBe("x://");
  });

  it("omits line/col placeholders when values are absent", () => {
    expect(
      applyEditorTemplate("x://{absPath:raw}:{line}", {
        ...ctx,
        line: undefined,
      })
    ).toBe("x:///Users/me/proj/drafts/index.md:");
  });
});
