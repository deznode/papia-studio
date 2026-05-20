import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { MarketplaceError, type InstalledPreset } from "@papia/text-core";
import { db } from "../db";
import { InstalledPresetService } from "../installed-presets";

beforeEach(async () => {
  await db.installedPresets.clear();
});

/**
 * Build a synthetic InstalledPreset record for tests. Fields not relevant
 * to the test are filled with valid stub values.
 */
function makeRecord(overrides: Partial<InstalledPreset> = {}): InstalledPreset {
  const id = overrides.id ?? "papia-presets/health-basics";
  return {
    id,
    manifest: {
      schemaVersion: 1,
      id,
      name: "Health Basics",
      description: "Core health terminology.",
      domain: "health",
      version: "1.0.0",
      license: "CC-BY-SA-4.0",
      entryCount: 12,
      sourceLanguage: "en",
      targetLanguage: "kea",
      authors: [{ name: "Test Author", github: "test" }],
      sources: ["https://example.org"],
      createdAt: "2026-01-01",
      updatedAt: "2026-05-01",
    },
    entries: [],
    installedAt: 1_700_000_000_000,
    installedVersion: "1.0.0",
    ...overrides,
  };
}

describe("InstalledPresetService", () => {
  describe("install()", () => {
    it("inserts a new record and returns it", async () => {
      const record = makeRecord();
      const result = await InstalledPresetService.install(record);
      expect(result).toEqual(record);
      expect(await db.installedPresets.count()).toBe(1);
    });

    it("upserts on conflicting id (overwrites prior record)", async () => {
      const original = makeRecord({ installedVersion: "1.0.0" });
      await InstalledPresetService.install(original);

      const upgraded = makeRecord({
        installedVersion: "1.1.0",
        installedAt: 1_700_000_100_000,
      });
      await InstalledPresetService.install(upgraded);

      const stored = await db.installedPresets.get(original.id);
      expect(stored?.installedVersion).toBe("1.1.0");
      expect(await db.installedPresets.count()).toBe(1);
    });
  });

  describe("uninstall()", () => {
    it("removes an existing record and returns true", async () => {
      const record = makeRecord();
      await InstalledPresetService.install(record);

      const removed = await InstalledPresetService.uninstall(record.id);
      expect(removed).toBe(true);
      expect(await db.installedPresets.count()).toBe(0);
    });

    it("returns false when the id is unknown", async () => {
      const removed = await InstalledPresetService.uninstall("does-not-exist");
      expect(removed).toBe(false);
    });
  });

  describe("getAll()", () => {
    it("returns all installed presets in installedAt ascending order", async () => {
      const c = makeRecord({ id: "c", installedAt: 3 });
      const a = makeRecord({ id: "a", installedAt: 1 });
      const b = makeRecord({ id: "b", installedAt: 2 });
      // Insert out of order to verify the index-driven sort.
      await InstalledPresetService.install(c);
      await InstalledPresetService.install(a);
      await InstalledPresetService.install(b);

      const all = await InstalledPresetService.getAll();
      expect(all.map((p) => p.id)).toEqual(["a", "b", "c"]);
    });

    it("returns an empty array when no presets are installed", async () => {
      expect(await InstalledPresetService.getAll()).toEqual([]);
    });
  });

  describe("getById()", () => {
    it("returns the matching record", async () => {
      const record = makeRecord({ id: "x" });
      await InstalledPresetService.install(record);

      const found = await InstalledPresetService.getById("x");
      expect(found?.id).toBe("x");
    });

    it("returns undefined when the id is unknown", async () => {
      expect(await InstalledPresetService.getById("missing")).toBeUndefined();
    });
  });

  describe("update()", () => {
    it("merges patch fields into the stored record and returns the result", async () => {
      const record = makeRecord({ installedVersion: "1.0.0" });
      await InstalledPresetService.install(record);

      const updated = await InstalledPresetService.update(record.id, {
        installedVersion: "1.1.0",
        installedAt: 1_800_000_000_000,
      });

      expect(updated?.installedVersion).toBe("1.1.0");
      expect(updated?.installedAt).toBe(1_800_000_000_000);

      const reread = await db.installedPresets.get(record.id);
      expect(reread?.installedVersion).toBe("1.1.0");
    });

    it("returns undefined when the id does not exist", async () => {
      const result = await InstalledPresetService.update("missing", {
        installedVersion: "9.9.9",
      });
      expect(result).toBeUndefined();
    });

    it("preserves the original id even if the patch tries to change it", async () => {
      const record = makeRecord({ id: "stable" });
      await InstalledPresetService.install(record);

      // Dexie's primary-key updates are ignored at runtime; the type
      // permits the field via Partial<InstalledPreset>, but the service
      // re-applies `id: existing.id` to guarantee primary-key stability.
      const updated = await InstalledPresetService.update("stable", {
        id: "renamed",
      });
      expect(updated?.id).toBe("stable");
    });
  });

  describe("count()", () => {
    it("returns the total number of installed presets", async () => {
      expect(await InstalledPresetService.count()).toBe(0);

      await InstalledPresetService.install(makeRecord({ id: "a" }));
      await InstalledPresetService.install(makeRecord({ id: "b" }));

      expect(await InstalledPresetService.count()).toBe(2);
    });
  });

  describe("error wrapping", () => {
    it("wraps underlying Dexie errors as MarketplaceError on install", async () => {
      // Simulate a Dexie failure by closing the database underneath the
      // service. Dexie throws DatabaseClosedError on subsequent ops.
      db.close();
      try {
        await expect(
          InstalledPresetService.install(makeRecord())
        ).rejects.toBeInstanceOf(MarketplaceError);
      } finally {
        await db.open();
      }
    });
  });
});
