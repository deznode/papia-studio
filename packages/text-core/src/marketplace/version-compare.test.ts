import { describe, it, expect } from "vitest";
import { hasUpdate, compareSemver } from "./version-compare.js";
import { MarketplaceError } from "./types.js";

describe("compareSemver", () => {
  it.each([
    ["1.0.0", "1.0.1", -1],
    ["1.0.1", "1.0.0", 1],
    ["1.0.0", "1.0.0", 0],
    ["2.0.0", "1.99.99", 1],
    ["1.2.3", "1.10.0", -1], // numeric (not lexicographic) compare
    ["0.0.1", "0.1.0", -1],
  ] as const)("compares %s vs %s → %i", (a, b, expected) => {
    expect(compareSemver(a, b)).toBe(expected);
  });

  it("treats pre-release as LESS than the same release (1.0.0-rc.1 < 1.0.0)", () => {
    expect(compareSemver("1.0.0-rc.1", "1.0.0")).toBe(-1);
    expect(compareSemver("1.0.0", "1.0.0-rc.1")).toBe(1);
  });

  it("orders pre-release identifiers numerically (rc.1 < rc.2 < rc.10)", () => {
    expect(compareSemver("1.0.0-rc.1", "1.0.0-rc.2")).toBe(-1);
    expect(compareSemver("1.0.0-rc.2", "1.0.0-rc.10")).toBe(-1);
  });

  it("ignores build metadata (1.0.0+a equals 1.0.0+b)", () => {
    expect(compareSemver("1.0.0+abc", "1.0.0+def")).toBe(0);
  });

  it("returns the literal -1 | 0 | 1 union (usable directly with Array.sort)", () => {
    const versions = ["1.10.0", "1.2.0", "1.0.0-rc.1", "1.0.0"];
    const sorted = [...versions].sort(compareSemver);
    expect(sorted).toEqual(["1.0.0-rc.1", "1.0.0", "1.2.0", "1.10.0"]);
  });

  it.each([
    ["", "1.0.0"],
    ["1.0", "1.0.0"],
    ["1.0.0.0", "1.0.0"],
    ["not-a-version", "1.0.0"],
  ] as const)("throws MarketplaceError for invalid input %s", (a, b) => {
    expect(() => compareSemver(a, b)).toThrow(MarketplaceError);
  });

  it("accepts the leading-v prefix (matches semver.js documented behavior)", () => {
    // semver.js's `valid()` strips a leading `v` and returns the cleaned
    // version — this isn't strict SemVer 2.0.0, but the catalog schemas
    // (JSON Schema regex) reject `v`-prefixed values upstream, so our
    // wrapper doesn't need to be stricter than the library.
    expect(compareSemver("v1.0.0", "1.0.0")).toBe(0);
  });

  it("throws when the second argument is invalid", () => {
    expect(() => compareSemver("1.0.0", "garbage")).toThrow(MarketplaceError);
  });

  it("error message identifies which argument was invalid", () => {
    expect(() => compareSemver("1.0.0", "garbage")).toThrow(
      /invalid semver for b/
    );
    expect(() => compareSemver("garbage", "1.0.0")).toThrow(
      /invalid semver for a/
    );
  });

  it("rejects non-string input even when truthy", () => {
    // The JSON-typed catalog payload should already be strings, but the
    // helper sits at a typed-error boundary — defend against accidental
    // numeric or object inputs from misuse.
    expect(() => compareSemver(1 as unknown as string, "1.0.0")).toThrow(
      MarketplaceError
    );
  });
});

describe("hasUpdate", () => {
  it("is true when latest > installed", () => {
    expect(hasUpdate("1.0.0", "1.0.1")).toBe(true);
    expect(hasUpdate("1.0.0", "2.0.0")).toBe(true);
  });

  it("is false when versions are equal", () => {
    expect(hasUpdate("1.0.0", "1.0.0")).toBe(false);
  });

  it("is false when installed is newer (downgrade scenario)", () => {
    expect(hasUpdate("2.0.0", "1.0.0")).toBe(false);
  });

  it("treats a stable release as an update over a pre-release of the same version", () => {
    // 1.0.0-rc.1 → 1.0.0 IS an update.
    expect(hasUpdate("1.0.0-rc.1", "1.0.0")).toBe(true);
  });

  it("does not flag an update when latest is an older pre-release", () => {
    expect(hasUpdate("1.0.0", "1.0.0-rc.1")).toBe(false);
  });

  it("ignores build metadata", () => {
    expect(hasUpdate("1.0.0+abc", "1.0.0+def")).toBe(false);
  });

  it("throws MarketplaceError on invalid input", () => {
    expect(() => hasUpdate("not-semver", "1.0.0")).toThrow(MarketplaceError);
  });
});
