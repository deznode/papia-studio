/**
 * v9 → v10 migration (spec 048 / ADR-0020).
 *
 * Verifies the FIRST real `upgrade(tx => …)` callback in this repo behaves
 * correctly:
 *  - seeds the default user collection,
 *  - bulk-migrates every legacy `userWords` row into `collectionEntries`,
 *  - is idempotent across a close + reopen,
 *  - preserves `userWords` untouched.
 */
import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BundleDatabase,
  DEFAULT_COLLECTION_ID,
  DEFAULT_COLLECTION_NAME,
  type UserWord,
} from "../db";

const DB_NAME = "skrebe-mig-test";

/**
 * Production-mirrored v9 schema for pre-seeding. Strings MUST stay in lockstep
 * with the v9 declaration in `db.ts` so the BundleDatabase upgrade path
 * matches the production code path.
 */
function makeV9SeedDb(name: string): Dexie {
  const d = new Dexie(name);
  d.version(9).stores({
    bundles: "meta.id, meta.updatedAt, archived",
    userWords: "id, word, pos, dialect, createdAt",
    globalGlossary: "id, source, policy",
    wordCorrections: "id, [sourceId+originalWord], sourceId, createdAt",
    translationMemory:
      "id, sourceNormalized, bundleId, [bundleId+segmentId], createdAt, updatedAt",
    dirHandles: "id",
    installedPresets: "id, manifest.domain, installedAt",
    catalogCache: "url, fetchedAt",
    userPreferences: "key",
  });
  return d;
}

function deleteTestDb(): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });
}

beforeEach(async () => {
  await deleteTestDb();
});

afterEach(async () => {
  await deleteTestDb();
});

describe("BundleDatabase v9 → v10 migration", () => {
  it("seeds the default collection and bulk-migrates userWords on first boot", async () => {
    // Pre-seed a v9 IDB with three diverse userWords rows
    const seedDb = makeV9SeedDb(DB_NAME);
    await seedDb.open();
    const seedRows: UserWord[] = [
      {
        id: "u1",
        word: "kaza",
        english: "house",
        pos: "noun",
        dialect: "common",
        createdAt: "2026-01-01T00:00:00Z",
        source: "user",
        flags: ["needs-review"],
        example: "n sta na kaza",
        notes: "common noun",
      },
      {
        id: "u2",
        word: "agu",
        english: "water",
        pos: "noun",
        createdAt: "2026-01-02T00:00:00Z",
        source: "user",
      },
      {
        id: "u3",
        word: "kume",
        english: "to eat",
        pos: "verb",
        dialect: "badiu",
        createdAt: "2026-01-03T00:00:00Z",
        source: "imported",
        flags: ["needs-review", "ocr-artifact"],
      },
    ];
    await seedDb.table<UserWord, string>("userWords").bulkAdd(seedRows);
    seedDb.close();

    // Open at v10 — upgrade callback fires
    const dbV10 = new BundleDatabase(DB_NAME);
    await dbV10.open();

    const collections = await dbV10.collections.toArray();
    const entries = await dbV10.collectionEntries.toArray();
    // Spec 052 W3/T-15: `userWords` is dropped in v11. The migration chain
    // here is v9 → v10 → v11, so the legacy store is gone by the time the
    // test reads back. The migrated data lives in `collectionEntries`.

    // Default collection seeded
    expect(collections).toHaveLength(1);
    expect(collections[0]).toMatchObject({
      id: DEFAULT_COLLECTION_ID,
      name: DEFAULT_COLLECTION_NAME,
    });
    expect(typeof collections[0]!.createdAt).toBe("number");
    expect(typeof collections[0]!.updatedAt).toBe("number");

    // 1:1 bulk migration
    expect(entries).toHaveLength(3);
    expect(entries.every((e) => e.collectionId === DEFAULT_COLLECTION_ID)).toBe(
      true
    );

    // Field-mapping spot check on the richest row
    const kazaEntry = entries.find((e) => e.word === "kaza");
    expect(kazaEntry).toBeDefined();
    expect(kazaEntry).toMatchObject({
      collectionId: DEFAULT_COLLECTION_ID,
      word: "kaza",
      english: "house",
      pos: "noun",
      dialect: "common",
      example: "n sta na kaza",
      notes: "common noun",
      flags: ["needs-review"],
    });
    // createdAt converted from ISO string to epoch ms
    expect(typeof kazaEntry!.createdAt).toBe("number");
    expect(kazaEntry!.createdAt).toBe(Date.parse("2026-01-01T00:00:00Z"));
    // id is a fresh nanoid, NOT the source userWord id
    expect(kazaEntry!.id).not.toBe("u1");
    expect(kazaEntry!.id.length).toBeGreaterThan(0);

    // Multi-flag row preserved
    const kumeEntry = entries.find((e) => e.word === "kume");
    expect(kumeEntry?.flags).toEqual(["needs-review", "ocr-artifact"]);

    dbV10.close();
  });

  it("is idempotent across a close + reopen (no double migration)", async () => {
    // Pre-seed v9
    const seedDb = makeV9SeedDb(DB_NAME);
    await seedDb.open();
    await seedDb.table<UserWord, string>("userWords").bulkAdd([
      {
        id: "u1",
        word: "kaza",
        english: "house",
        createdAt: "2026-01-01T00:00:00Z",
        source: "user",
      },
      {
        id: "u2",
        word: "agu",
        english: "water",
        createdAt: "2026-01-02T00:00:00Z",
        source: "user",
      },
    ]);
    seedDb.close();

    // Boot 1: upgrade fires
    const db1 = new BundleDatabase(DB_NAME);
    await db1.open();
    expect(await db1.collectionEntries.count()).toBe(2);
    expect(await db1.collections.count()).toBe(1);
    db1.close();

    // Boot 2: upgrade should be a no-op (Dexie won't even invoke it because
    // version is unchanged; the count-check guard would defuse it anyway)
    const db2 = new BundleDatabase(DB_NAME);
    await db2.open();
    expect(await db2.collectionEntries.count()).toBe(2);
    expect(await db2.collections.count()).toBe(1);
    // Spec 052 W3/T-15: `userWords` is dropped in v11. Idempotency at the
    // collectionEntries layer is what matters here.

    db2.close();
  });

  it("seeds the default collection with no entries when userWords is empty", async () => {
    const seedDb = makeV9SeedDb(DB_NAME);
    await seedDb.open();
    seedDb.close();

    const dbV10 = new BundleDatabase(DB_NAME);
    await dbV10.open();

    const collections = await dbV10.collections.toArray();
    const entries = await dbV10.collectionEntries.toArray();

    expect(collections).toHaveLength(1);
    expect(collections[0]!.id).toBe(DEFAULT_COLLECTION_ID);
    expect(entries).toHaveLength(0);

    dbV10.close();
  });
});
