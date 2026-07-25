import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import type { DocumentBundle } from "@papia/text-core";
import { db } from "../db";
import { loadBundle, saveBundle } from "../bundles";

beforeEach(async () => {
  await db.bundles.clear();
});

function v02Record(overrides?: Partial<DocumentBundle>): DocumentBundle {
  return {
    version: "0.2",
    meta: {
      id: "b-legacy",
      title: "Legacy v0.2",
      createdAt: "2026-04-01T00:00:00Z",
      updatedAt: "2026-04-01T00:00:00Z",
      sourceLanguage: "en",
      targetLanguage: "kea",
    },
    source: { text: "Hello" },
    target: { text: "Ola" },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...overrides,
  } as DocumentBundle;
}

describe("loadBundle (v0.2 → v0.4 silent migration)", () => {
  it("upgrades a v0.2 record stored in IndexedDB to v0.4 on load", async () => {
    await db.bundles.put(v02Record());

    const loaded = await loadBundle("b-legacy");

    expect(loaded).toBeDefined();
    // migrateBundle chains 0.2 → 0.3 → 0.4 (spec 058 schema bump).
    expect(loaded!.version).toBe("0.4");
    expect(loaded!.source?.text).toBe("Hello");
    expect(loaded!.target?.text).toBe("Ola");
  });

  it("persists the migrated v0.4 record back to Dexie (write-back)", async () => {
    await db.bundles.put(v02Record());

    await loadBundle("b-legacy");

    const onDisk = await db.bundles.get("b-legacy");
    expect(onDisk?.version).toBe("0.4");
  });

  it("does not write back when the on-disk record is already v0.4", async () => {
    const v04: DocumentBundle = { ...v02Record(), version: "0.4" };
    await db.bundles.put(v04);

    const before = await db.bundles.get("b-legacy");
    const beforeStr = JSON.stringify(before);

    await loadBundle("b-legacy");

    const after = await db.bundles.get("b-legacy");
    expect(JSON.stringify(after)).toBe(beforeStr);
  });

  it("returns undefined when the bundle does not exist", async () => {
    const loaded = await loadBundle("missing");
    expect(loaded).toBeUndefined();
  });

  it("round-trips: load → saveBundle preserves migrated v0.4 version", async () => {
    await db.bundles.put(v02Record());

    const loaded = await loadBundle("b-legacy");
    expect(loaded?.version).toBe("0.4");

    await saveBundle(loaded!);

    const reloaded = await db.bundles.get("b-legacy");
    expect(reloaded?.version).toBe("0.4");
  });
});
