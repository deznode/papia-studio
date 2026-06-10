/**
 * v10 → v11 migration (spec 052 / FR-004 / T-15).
 *
 * Verifies that the `userWords` store drops and any post-v10 stragglers
 * land in the default "My words" collection, with same-headword conflicts
 * preserving the existing entry and flagging it `'needs-review'`.
 *
 * The v10 step already bulk-copied legacy userWords. v11 handles:
 *  - rows written to `userWords` AFTER v10 upgrade but BEFORE editor T-18,
 *  - dropping the store cleanly,
 *  - idempotency on re-open.
 */
import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BundleDatabase,
  DEFAULT_COLLECTION_ID,
  DEFAULT_COLLECTION_NAME,
  type Collection,
  type CollectionEntry,
  type UserWord,
} from "../db";

const DB_NAME = "skrebe-v11-mig-test";

/**
 * Production-mirrored v10 schema for pre-seeding the post-v10 / pre-v11
 * state. Mirrors the v10 declaration in `db.ts` byte-for-byte.
 */
function makeV10SeedDb(name: string): Dexie {
  const d = new Dexie(name);
  d.version(10).stores({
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
    collections: "id, createdAt, updatedAt",
    collectionEntries:
      "id, collectionId, word, pos, dialect, createdAt, [collectionId+word]",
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

describe("BundleDatabase v10 → v11 migration", () => {
  it("copies post-v10 stragglers and drops the userWords store", async () => {
    // Seed v10 with the default collection already present (post-v10 state)
    // plus three "straggler" userWords (written between v10 and v11).
    const seedDb = makeV10SeedDb(DB_NAME);
    await seedDb.open();
    const now = Date.now();
    await seedDb.table<Collection, string>("collections").put({
      id: DEFAULT_COLLECTION_ID,
      name: DEFAULT_COLLECTION_NAME,
      createdAt: now,
      updatedAt: now,
    });
    const stragglers: UserWord[] = [
      {
        id: "u1",
        word: "kaza",
        english: "house",
        pos: "noun",
        dialect: "common",
        createdAt: "2026-06-01T00:00:00Z",
        source: "user",
      },
      {
        id: "u2",
        word: "agu",
        english: "water",
        createdAt: "2026-06-02T00:00:00Z",
        source: "user",
      },
      {
        id: "u3",
        word: "kume",
        english: "to eat",
        createdAt: "2026-06-03T00:00:00Z",
        source: "imported",
      },
    ];
    await seedDb.table<UserWord, string>("userWords").bulkAdd(stragglers);
    seedDb.close();

    // Open at v11 — upgrade callback runs migrateUserWordsIntoMyWords + drops table
    const dbV11 = new BundleDatabase(DB_NAME);
    await dbV11.open();

    const entries = await dbV11.collectionEntries.toArray();
    expect(entries).toHaveLength(3);
    expect(entries.every((e) => e.collectionId === DEFAULT_COLLECTION_ID)).toBe(
      true
    );
    const kaza = entries.find((e) => e.word === "kaza");
    expect(kaza).toMatchObject({
      collectionId: DEFAULT_COLLECTION_ID,
      word: "kaza",
      english: "house",
      pos: "noun",
      dialect: "common",
    });
    expect(kaza!.flags).toContain("migrated-from-userwords");

    // userWords store dropped — accessing it should throw or yield empty
    let userWordsAccessible = true;
    try {
      // Dexie raises when querying a missing table once the schema bump took
      // effect. Catch and assert the table is gone.
      await dbV11.userWords.toArray();
      userWordsAccessible = (await dbV11.userWords.count()) > 0;
    } catch {
      userWordsAccessible = false;
    }
    expect(userWordsAccessible).toBe(false);

    // Sentinel set on the default collection
    const stamped = (await dbV11.collections.get(DEFAULT_COLLECTION_ID)) as
      | (Collection & { metadata?: Record<string, unknown> })
      | undefined;
    expect(stamped?.metadata?.migratedFromUserWords).toBe(true);

    dbV11.close();
  });

  it("is idempotent — no duplicate entries on re-open", async () => {
    // Boot 1: seed + upgrade to v11.
    const seedDb = makeV10SeedDb(DB_NAME);
    await seedDb.open();
    const now = Date.now();
    await seedDb.table<Collection, string>("collections").put({
      id: DEFAULT_COLLECTION_ID,
      name: DEFAULT_COLLECTION_NAME,
      createdAt: now,
      updatedAt: now,
    });
    await seedDb.table<UserWord, string>("userWords").bulkAdd([
      {
        id: "u1",
        word: "kaza",
        english: "house",
        createdAt: "2026-06-01T00:00:00Z",
        source: "user",
      },
    ]);
    seedDb.close();

    const db1 = new BundleDatabase(DB_NAME);
    await db1.open();
    const entriesAfterFirst = await db1.collectionEntries.toArray();
    expect(entriesAfterFirst).toHaveLength(1);
    db1.close();

    // Boot 2: no upgrade runs (already on v11), but re-open must not duplicate.
    const db2 = new BundleDatabase(DB_NAME);
    await db2.open();
    const entriesAfterSecond = await db2.collectionEntries.toArray();
    expect(entriesAfterSecond).toHaveLength(1);
    db2.close();
  });

  it("handles same-headword conflict — existing entry untouched, flagged 'needs-review'", async () => {
    // Seed v10: default collection has an existing "oi" entry, AND a userWords
    // straggler also named "oi". v11 should keep the existing entry, flag it,
    // and skip the copy.
    const seedDb = makeV10SeedDb(DB_NAME);
    await seedDb.open();
    const now = Date.now();
    await seedDb.table<Collection, string>("collections").put({
      id: DEFAULT_COLLECTION_ID,
      name: DEFAULT_COLLECTION_NAME,
      createdAt: now,
      updatedAt: now,
    });
    await seedDb.table<CollectionEntry, string>("collectionEntries").put({
      id: "existing-oi",
      collectionId: DEFAULT_COLLECTION_ID,
      word: "oi",
      english: "hi",
      flags: [],
      createdAt: now,
    });
    await seedDb.table<UserWord, string>("userWords").put({
      id: "u-oi",
      word: "Oi", // Different case — verify case-insensitive match
      english: "hello",
      createdAt: "2026-06-01T00:00:00Z",
      source: "user",
    });
    seedDb.close();

    const dbV11 = new BundleDatabase(DB_NAME);
    await dbV11.open();

    const entries = await dbV11.collectionEntries.toArray();
    // Still 1 entry — the existing one. No duplicate.
    expect(entries).toHaveLength(1);
    const oi = entries[0]!;
    expect(oi.id).toBe("existing-oi");
    expect(oi.english).toBe("hi"); // not overwritten by "hello"
    expect(oi.flags).toContain("needs-review");

    dbV11.close();
  });

  it("is a no-op when userWords is already empty", async () => {
    // Seed v10 with default collection but no userWords rows.
    const seedDb = makeV10SeedDb(DB_NAME);
    await seedDb.open();
    const now = Date.now();
    await seedDb.table<Collection, string>("collections").put({
      id: DEFAULT_COLLECTION_ID,
      name: DEFAULT_COLLECTION_NAME,
      createdAt: now,
      updatedAt: now,
    });
    seedDb.close();

    const dbV11 = new BundleDatabase(DB_NAME);
    await dbV11.open();

    const entries = await dbV11.collectionEntries.toArray();
    expect(entries).toHaveLength(0);

    // Sentinel still stamped on the existing collection
    const stamped = (await dbV11.collections.get(DEFAULT_COLLECTION_ID)) as
      | (Collection & { metadata?: Record<string, unknown> })
      | undefined;
    expect(stamped?.metadata?.migratedFromUserWords).toBe(true);

    dbV11.close();
  });
});
