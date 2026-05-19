/**
 * useEffectiveGlossary merge tests (spec-043 T-18).
 *
 * Covers the four-layer merge contract from FR-008 / FR-008b. The hook
 * itself is just a `useLiveQuery` over Dexie + `settingsService`; the
 * meaningful logic lives in the exported pure functions `mergeGlossaries`
 * and `orderPresets`. Testing those directly avoids fakeIndexedDB setup
 * for what is effectively map/reduce code.
 */

import { describe, it, expect } from "vitest";
import type { GlossaryEntry, InstalledPreset } from "@papia/text-core";
import { mergeGlossaries, orderPresets } from "./useEffectiveGlossary";

function entry(
  id: string,
  source: string,
  policy: GlossaryEntry["policy"] = "must",
  targets: string[] = [`${source}-target`]
): GlossaryEntry {
  return { id, source, targets, policy };
}

function preset(
  id: string,
  name: string,
  installedAt: number,
  entries: GlossaryEntry[]
): InstalledPreset {
  return {
    id,
    installedAt,
    installedVersion: "1.0.0",
    manifest: {
      schemaVersion: 1,
      id,
      name,
      description: `${name} preset`,
      domain: "test",
      version: "1.0.0",
      license: "CC-BY-SA-4.0",
      entryCount: entries.length,
      sourceLanguage: "en",
      targetLanguage: "kea",
      authors: [],
      sources: [],
      createdAt: new Date(installedAt).toISOString(),
      updatedAt: new Date(installedAt).toISOString(),
    },
    entries,
  };
}

describe("orderPresets", () => {
  it("returns oldest-installed first when no priority order is set", () => {
    const a = preset("a", "Alpha", 1000, []);
    const b = preset("b", "Beta", 2000, []);
    const c = preset("c", "Gamma", 3000, []);
    const ordered = orderPresets([c, a, b], []);
    expect(ordered.map((p) => p.id)).toEqual(["a", "b", "c"]);
  });

  it("with priority [A, B] orders [..., B, A] so A overwrites B", () => {
    const a = preset("a", "Alpha", 3000, []);
    const b = preset("b", "Beta", 1000, []);
    const ordered = orderPresets([a, b], ["a", "b"]);
    expect(ordered.map((p) => p.id)).toEqual(["b", "a"]);
  });

  it("places unlisted presets BEFORE listed ones (lowest priority)", () => {
    const a = preset("a", "Alpha", 5000, []);
    const b = preset("b", "Beta", 1000, []);
    const c = preset("c", "Gamma", 3000, []);
    const ordered = orderPresets([a, b, c], ["a"]);
    expect(ordered.map((p) => p.id)).toEqual(["b", "c", "a"]);
  });

  it("sorts unlisted presets by installedAt asc", () => {
    const a = preset("a", "Alpha", 1000, []);
    const b = preset("b", "Beta", 3000, []);
    const c = preset("c", "Gamma", 2000, []);
    const ordered = orderPresets([b, a, c], ["a"]);
    expect(ordered.slice(0, 2).map((p) => p.id)).toEqual(["c", "b"]);
  });
});

describe("mergeGlossaries — four-layer order", () => {
  it("returns empty when every layer is empty", () => {
    expect(mergeGlossaries([], [], [], [])).toEqual([]);
  });

  it("bundle > global > preset > nothing (highest layer wins on conflict)", () => {
    const presetEntry = entry("p1", "hello", "must", ["preset-target"]);
    const globalEntry = entry("g1", "hello", "must", ["global-target"]);
    const bundleEntry = entry("b1", "hello", "must", ["bundle-target"]);

    const fromPreset = mergeGlossaries(
      [preset("pkg", "Pkg", 1000, [presetEntry])],
      [],
      [],
      []
    );
    expect(fromPreset[0]!.targets).toEqual(["preset-target"]);
    expect(fromPreset[0]!._origin.kind).toBe("preset");

    const presetVsGlobal = mergeGlossaries(
      [preset("pkg", "Pkg", 1000, [presetEntry])],
      [],
      [globalEntry],
      []
    );
    expect(presetVsGlobal[0]!.targets).toEqual(["global-target"]);
    expect(presetVsGlobal[0]!._origin.kind).toBe("global");

    const globalVsBundle = mergeGlossaries(
      [preset("pkg", "Pkg", 1000, [presetEntry])],
      [],
      [globalEntry],
      [bundleEntry]
    );
    expect(globalVsBundle[0]!.targets).toEqual(["bundle-target"]);
    expect(globalVsBundle[0]!._origin.kind).toBe("bundle");
  });

  it("dedups source case-insensitively across all four layers", () => {
    const merged = mergeGlossaries(
      [preset("p", "P", 1000, [entry("p1", "HELLO")])],
      [],
      [entry("g1", "Hello")],
      [entry("b1", "hello")]
    );
    expect(merged).toHaveLength(1);
    expect(merged[0]!.id).toBe("b1");
  });

  it("keeps disjoint entries from every layer", () => {
    const merged = mergeGlossaries(
      [preset("p", "P", 1000, [entry("p1", "alpha")])],
      [],
      [entry("g1", "beta")],
      [entry("b1", "gamma")]
    );
    expect(merged).toHaveLength(3);
    const byOrigin = new Map(
      merged.map((e) => [e.source, e._origin.kind] as const)
    );
    expect(byOrigin.get("alpha")).toBe("preset");
    expect(byOrigin.get("beta")).toBe("global");
    expect(byOrigin.get("gamma")).toBe("bundle");
  });
});

describe("mergeGlossaries — preset-to-preset precedence", () => {
  it("last-installed-wins by default (no priority order)", () => {
    const older = preset("a", "Alpha", 1000, [
      entry("a1", "shared", "must", ["a-target"]),
    ]);
    const newer = preset("b", "Beta", 2000, [
      entry("b1", "shared", "must", ["b-target"]),
    ]);
    const merged = mergeGlossaries([older, newer], [], [], []);
    expect(merged).toHaveLength(1);
    expect(merged[0]!.targets).toEqual(["b-target"]);
    expect(merged[0]!._origin).toMatchObject({
      kind: "preset",
      presetId: "b",
      presetName: "Beta",
      installedVersion: "1.0.0",
      installedAt: 2000,
    });
  });

  it("priority [A, B]: A wins over B regardless of install order", () => {
    const a = preset("a", "Alpha", 5000, [
      entry("a1", "shared", "must", ["a-target"]),
    ]);
    const b = preset("b", "Beta", 1000, [
      entry("b1", "shared", "must", ["b-target"]),
    ]);
    const merged = mergeGlossaries([a, b], ["a", "b"], [], []);
    expect(merged[0]!.targets).toEqual(["a-target"]);
    expect((merged[0]!._origin as { presetId: string }).presetId).toBe("a");
  });

  it("partial priority: an unlisted preset ends up lower than any listed preset", () => {
    const listed = preset("a", "Alpha", 1000, [
      entry("a1", "shared", "must", ["a-target"]),
    ]);
    const unlisted = preset("c", "Gamma", 5000, [
      entry("c1", "shared", "must", ["c-target"]),
    ]);
    const merged = mergeGlossaries([listed, unlisted], ["a"], [], []);
    expect(merged[0]!.targets).toEqual(["a-target"]);
    expect((merged[0]!._origin as { presetId: string }).presetId).toBe("a");
  });
});

describe("mergeGlossaries — _origin attribution", () => {
  it("preset entries carry presetId, presetName, installedVersion, installedAt", () => {
    const merged = mergeGlossaries(
      [preset("dom-health", "Health", 1000, [entry("p1", "fever")])],
      [],
      [],
      []
    );
    expect(merged[0]!._origin).toEqual({
      kind: "preset",
      presetId: "dom-health",
      presetName: "Health",
      installedVersion: "1.0.0",
      installedAt: 1000,
    });
  });

  it("global entries carry `{ kind: 'global' }` with no extra fields", () => {
    const merged = mergeGlossaries([], [], [entry("g1", "g")], []);
    expect(merged[0]!._origin).toEqual({ kind: "global" });
  });

  it("bundle entries carry `{ kind: 'bundle' }` with no extra fields", () => {
    const merged = mergeGlossaries([], [], [], [entry("b1", "b")]);
    expect(merged[0]!._origin).toEqual({ kind: "bundle" });
  });
});
