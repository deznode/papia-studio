/**
 * PresetPriorityList tests (spec-043 T-23). Covers the pure ordering
 * function plus the service-side wiring in InstalledPresetService that
 * keeps `presetPriorityOrder` in sync with installs/uninstalls.
 */

import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { InstalledPreset } from "@papia/text-core";
import { db } from "@/lib/storage/db";
import { InstalledPresetService } from "@/lib/storage/installed-presets";
import { settingsService } from "@/services/settingsService";
import { displayOrder } from "./PresetPriorityList";

function makePreset(
  id: string,
  name: string,
  installedAt: number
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
      entryCount: 0,
      sourceLanguage: "en",
      targetLanguage: "kea",
      authors: [],
      sources: [],
      createdAt: new Date(installedAt).toISOString(),
      updatedAt: new Date(installedAt).toISOString(),
    },
    entries: [],
  };
}

beforeEach(async () => {
  await db.installedPresets.clear();
  await db.userPreferences.clear();
});

afterEach(async () => {
  await db.installedPresets.clear();
  await db.userPreferences.clear();
});

describe("displayOrder", () => {
  it("returns newest-installed-first when no priority is set", () => {
    const a = makePreset("a", "Alpha", 1000);
    const b = makePreset("b", "Beta", 3000);
    const c = makePreset("c", "Gamma", 2000);
    expect(displayOrder([a, b, c], []).map((p) => p.id)).toEqual([
      "b",
      "c",
      "a",
    ]);
  });

  it("places priorityOrder presets first, in the listed order", () => {
    const a = makePreset("a", "Alpha", 1000);
    const b = makePreset("b", "Beta", 2000);
    expect(displayOrder([a, b], ["a", "b"]).map((p) => p.id)).toEqual([
      "a",
      "b",
    ]);
    expect(displayOrder([a, b], ["b", "a"]).map((p) => p.id)).toEqual([
      "b",
      "a",
    ]);
  });

  it("appends unlisted presets after listed ones in installedAt asc", () => {
    const a = makePreset("a", "Alpha", 5000);
    const b = makePreset("b", "Beta", 1000);
    const c = makePreset("c", "Gamma", 3000);
    expect(displayOrder([a, b, c], ["a"]).map((p) => p.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("skips priority ids that are not in the installed set", () => {
    const a = makePreset("a", "Alpha", 1000);
    expect(displayOrder([a], ["ghost", "a"]).map((p) => p.id)).toEqual(["a"]);
  });
});

describe("InstalledPresetService — priority order side effects (T-23)", () => {
  it("appending a new install only kicks in when the order is non-empty", async () => {
    await InstalledPresetService.install(makePreset("a", "Alpha", 1000));
    await InstalledPresetService.install(makePreset("b", "Beta", 2000));
    // No explicit order set yet — installs should NOT seed the priority array.
    expect(await settingsService.getPresetPriorityOrder()).toEqual([]);

    await settingsService.setPresetPriorityOrder(["a", "b"]);
    await InstalledPresetService.install(makePreset("c", "Gamma", 3000));
    // Now that order is non-empty, c lands at the bottom.
    expect(await settingsService.getPresetPriorityOrder()).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("re-installing (upsert / update path) does not re-append the id", async () => {
    await InstalledPresetService.install(makePreset("a", "Alpha", 1000));
    await InstalledPresetService.install(makePreset("b", "Beta", 2000));
    await settingsService.setPresetPriorityOrder(["b", "a"]);

    // Update a (e.g. T-19 update flow re-runs install with new version).
    await InstalledPresetService.install({
      ...makePreset("a", "Alpha", 1000),
      installedVersion: "1.1.0",
    });
    expect(await settingsService.getPresetPriorityOrder()).toEqual(["b", "a"]);
  });

  it("uninstalling removes the id from priorityOrder", async () => {
    await InstalledPresetService.install(makePreset("a", "Alpha", 1000));
    await InstalledPresetService.install(makePreset("b", "Beta", 2000));
    await InstalledPresetService.install(makePreset("c", "Gamma", 3000));
    await settingsService.setPresetPriorityOrder(["b", "c", "a"]);

    await InstalledPresetService.uninstall("c");
    expect(await settingsService.getPresetPriorityOrder()).toEqual(["b", "a"]);
  });

  it("uninstalling an id absent from priorityOrder is a no-op for settings", async () => {
    await InstalledPresetService.install(makePreset("a", "Alpha", 1000));
    await InstalledPresetService.install(makePreset("b", "Beta", 2000));
    await settingsService.setPresetPriorityOrder(["a"]);

    await InstalledPresetService.uninstall("b");
    expect(await settingsService.getPresetPriorityOrder()).toEqual(["a"]);
  });

  it("uninstalling when priorityOrder is empty leaves it empty", async () => {
    await InstalledPresetService.install(makePreset("a", "Alpha", 1000));
    await InstalledPresetService.uninstall("a");
    expect(await settingsService.getPresetPriorityOrder()).toEqual([]);
  });
});
