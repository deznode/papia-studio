import { describe, it, expect } from "vitest";
import { buildFinderUrl } from "./finder.js";

describe("buildFinderUrl", () => {
  it("builds a file:// URL for an absolute path", () => {
    expect(buildFinderUrl({ absPath: "/Users/me/proj/drafts/index.md" })).toBe(
      "file:///Users/me/proj/drafts/index.md"
    );
  });

  it("encodes spaces and special characters", () => {
    expect(buildFinderUrl({ absPath: "/Users/me/My Proj/lição.md" })).toBe(
      "file:///Users/me/My%20Proj/li%C3%A7%C3%A3o.md"
    );
  });

  it("rejects relative paths", () => {
    expect(() => buildFinderUrl({ absPath: "drafts/a.md" })).toThrow(
      /absolute/i
    );
  });
});
