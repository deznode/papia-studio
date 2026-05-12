import { describe, it, expect } from "vitest";
import { resolveNamedEditor, KNOWN_EDITORS } from "./editor-registry.js";

describe("editor-registry", () => {
  const ctx = {
    workspaceRoot: "/Users/me/proj",
    relPath: "drafts/index.md",
    absPath: "/Users/me/proj/drafts/index.md",
    line: 12,
    column: 4,
  };

  it("resolves 'skrebe' to a Skrebe deep-link", () => {
    const url = resolveNamedEditor("skrebe", ctx);
    expect(url).toContain("/editor/index");
    expect(url).toContain("file=drafts%2Findex.md");
  });

  it("resolves 'vscode' to a vscode://file URL with line + col", () => {
    const url = resolveNamedEditor("vscode", ctx);
    expect(url).toBe(
      "vscode://file/Users/me/proj/drafts/index.md:12:4"
    );
  });

  it("resolves 'finder' to a file:// URL", () => {
    const url = resolveNamedEditor("finder", ctx);
    expect(url).toBe("file:///Users/me/proj/drafts/index.md");
  });

  it("returns null for an unknown editor name", () => {
    expect(resolveNamedEditor("zed", ctx)).toBeNull();
  });

  it("exposes the set of known editor names", () => {
    expect(KNOWN_EDITORS).toEqual(["skrebe", "vscode", "finder"]);
  });

  it("returns null for stdin diagnostics regardless of editor", () => {
    const stdinCtx = { ...ctx, absPath: "<stdin>", relPath: "<stdin>" };
    expect(resolveNamedEditor("skrebe", stdinCtx)).toBeNull();
    expect(resolveNamedEditor("vscode", stdinCtx)).toBeNull();
    expect(resolveNamedEditor("finder", stdinCtx)).toBeNull();
  });
});
