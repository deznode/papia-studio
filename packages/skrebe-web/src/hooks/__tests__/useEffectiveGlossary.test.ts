import { describe, it, expect } from "vitest";
import { mergeGlossaries } from "../useEffectiveGlossary";
import type { GlossaryEntry } from "@papia/text-core";

function entry(
  id: string,
  source: string,
  policy: GlossaryEntry["policy"] = "must"
): GlossaryEntry {
  return { id, source, targets: [`${source}-target`], policy };
}

describe("mergeGlossaries", () => {
  it("returns bundle entries only when global is empty", () => {
    const bundle = [entry("b1", "hello")];
    const result = mergeGlossaries([], bundle);
    expect(result).toHaveLength(1);
    expect(result[0]!._origin).toBe("bundle");
    expect(result[0]!.source).toBe("hello");
  });

  it("returns global entries only when bundle is empty", () => {
    const global = [entry("g1", "world")];
    const result = mergeGlossaries(global, []);
    expect(result).toHaveLength(1);
    expect(result[0]!._origin).toBe("global");
    expect(result[0]!.source).toBe("world");
  });

  it("returns empty when both are empty", () => {
    const result = mergeGlossaries([], []);
    expect(result).toEqual([]);
  });

  it("per-bundle overrides global on same source (case-insensitive)", () => {
    const global = [entry("g1", "Hello")];
    const bundle = [entry("b1", "hello")];
    const result = mergeGlossaries(global, bundle);
    expect(result).toHaveLength(1);
    expect(result[0]!.id).toBe("b1");
    expect(result[0]!._origin).toBe("bundle");
  });

  it("includes both when sources differ", () => {
    const global = [entry("g1", "cat")];
    const bundle = [entry("b1", "dog")];
    const result = mergeGlossaries(global, bundle);
    expect(result).toHaveLength(2);
    const origins = result.map((e) => e._origin);
    expect(origins).toContain("bundle");
    expect(origins).toContain("global");
  });

  it("tags bundle entries with _origin: bundle", () => {
    const bundle = [entry("b1", "foo"), entry("b2", "bar")];
    const result = mergeGlossaries([], bundle);
    expect(result.every((e) => e._origin === "bundle")).toBe(true);
  });

  it("tags global entries with _origin: global", () => {
    const global = [entry("g1", "foo"), entry("g2", "bar")];
    const result = mergeGlossaries(global, []);
    expect(result.every((e) => e._origin === "global")).toBe(true);
  });

  it("handles multiple overrides correctly", () => {
    const global = [
      entry("g1", "alpha"),
      entry("g2", "beta"),
      entry("g3", "gamma"),
    ];
    const bundle = [entry("b1", "Alpha"), entry("b2", "GAMMA")];
    const result = mergeGlossaries(global, bundle);
    // alpha overridden, beta kept from global, gamma overridden
    expect(result).toHaveLength(3);
    const ids = result.map((e) => e.id);
    expect(ids).toContain("b1"); // bundle alpha
    expect(ids).toContain("b2"); // bundle gamma
    expect(ids).toContain("g2"); // global beta
  });
});
