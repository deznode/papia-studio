import { describe, it, expect } from "vitest";
import { buildVSCodeUrl } from "./vscode.js";

describe("buildVSCodeUrl", () => {
  it("builds a vscode://file URL with line + col", () => {
    expect(
      buildVSCodeUrl({
        absPath: "/Users/me/proj/drafts/index.md",
        line: 12,
        column: 4,
      })
    ).toBe("vscode://file/Users/me/proj/drafts/index.md:12:4");
  });

  it("omits column when not provided", () => {
    expect(buildVSCodeUrl({ absPath: "/Users/me/proj/a.md", line: 3 })).toBe(
      "vscode://file/Users/me/proj/a.md:3"
    );
  });

  it("omits line + column when neither is provided", () => {
    expect(buildVSCodeUrl({ absPath: "/Users/me/proj/a.md" })).toBe(
      "vscode://file/Users/me/proj/a.md"
    );
  });

  it("encodes spaces in the path", () => {
    expect(buildVSCodeUrl({ absPath: "/Users/me/My Proj/a.md", line: 1 })).toBe(
      "vscode://file/Users/me/My%20Proj/a.md:1"
    );
  });

  it("rejects relative paths", () => {
    expect(() => buildVSCodeUrl({ absPath: "drafts/a.md", line: 1 })).toThrow(
      /absolute/i
    );
  });

  it("rejects column without line", () => {
    expect(() => buildVSCodeUrl({ absPath: "/a.md", column: 3 })).toThrow(
      /column requires line/i
    );
  });
});
