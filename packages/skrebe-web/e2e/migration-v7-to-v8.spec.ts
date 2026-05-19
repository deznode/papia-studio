import { test, expect } from "@playwright/test";

/**
 * Dexie v7 → v8 migration test (spec-043 T-08).
 *
 * Seeds a Skrebe IndexedDB at schema v7 with realistic records across
 * every table that existed in v7 (bundles, userWords, globalGlossary,
 * wordCorrections, translationMemory, dirHandles), then loads the app
 * — which carries the v8 declaration — and asserts:
 *
 *   1. Every seeded record survives the v7 → v8 upgrade unchanged.
 *   2. The two new v8 tables (installedPresets, catalogCache) exist
 *      and are empty.
 *
 * Seeding goes through raw `indexedDB` APIs, NOT through the app's
 * Dexie singleton, so the seeded database is locked at v7 until the
 * app's bundle loads and triggers the upgrade. Anything that goes
 * through the singleton would race against (or pre-empt) the v8
 * declaration.
 *
 * Prerequisites:
 *   - Dev server running on localhost:3001 (`pnpm dev:web`).
 */

const DB_NAME = "skrebe";

// Dexie maps `version(N)` to IDB schema version `N * 10` (its internal
// granularity for fractional sub-versions). To simulate a device that
// was last on Dexie v7, the raw seed must open at IDB version 70 and
// the v8 app upgrades the on-disk schema to IDB version 80.
const V7_IDB_VERSION = 70;
const V8_IDB_VERSION = 80;

const V7_SCHEMA = {
  bundles: { keyPath: "meta.id", indexes: ["meta.updatedAt", "archived"] },
  userWords: {
    keyPath: "id",
    indexes: ["word", "pos", "dialect", "createdAt"],
  },
  globalGlossary: { keyPath: "id", indexes: ["source", "policy"] },
  wordCorrections: {
    keyPath: "id",
    indexes: ["[sourceId+originalWord]", "sourceId", "createdAt"],
  },
  translationMemory: {
    keyPath: "id",
    indexes: [
      "sourceNormalized",
      "bundleId",
      "[bundleId+segmentId]",
      "createdAt",
      "updatedAt",
    ],
  },
  dirHandles: { keyPath: "id", indexes: [] as string[] },
} as const;

/**
 * Realistic seed records — at least 2 per table, 12 total. Field shapes
 * mirror the production types so the migration test exercises real
 * structured-clone paths (nested objects in `bundles.meta`, compound
 * indexes in `wordCorrections` / `translationMemory`, etc.).
 */
const SEED = {
  bundles: [
    {
      meta: {
        id: "bundle-a",
        title: "Bundle A",
        createdAt: "2026-04-01T10:00:00Z",
        updatedAt: "2026-04-15T10:00:00Z",
      },
      source: { content: "hello world" },
      target: { content: "olá mundo" },
      archived: false,
    },
    {
      meta: {
        id: "bundle-b-archived",
        title: "Bundle B",
        createdAt: "2026-03-01T10:00:00Z",
        updatedAt: "2026-03-15T10:00:00Z",
      },
      source: { content: "good morning" },
      target: { content: "bon dia" },
      archived: true,
    },
  ],
  userWords: [
    {
      id: "uw-1",
      word: "kabuverdianu",
      english: "Cape Verdean",
      pos: "adjective",
      dialect: "common",
      createdAt: "2026-04-10T10:00:00Z",
      source: "user",
    },
    {
      id: "uw-2",
      word: "djuntamonti",
      english: "together",
      pos: "adverb",
      dialect: "badiu",
      createdAt: "2026-04-11T10:00:00Z",
      source: "user",
    },
  ],
  globalGlossary: [
    {
      id: "gg-1",
      source: "thank you",
      targets: ["obrigadu"],
      policy: "must",
    },
    {
      id: "gg-2",
      source: "please",
      targets: ["pur favor"],
      policy: "should",
    },
  ],
  wordCorrections: [
    {
      id: "wc-1",
      sourceId: "peace-corps",
      originalWord: "abandona",
      corrections: { english: "to abandon" },
      flags: ["needs-review"],
      createdAt: "2026-04-12T10:00:00Z",
      updatedAt: "2026-04-12T10:00:00Z",
    },
    {
      id: "wc-2",
      sourceId: "peace-corps",
      originalWord: "kasa",
      corrections: { english: "house" },
      flags: [],
      createdAt: "2026-04-13T10:00:00Z",
      updatedAt: "2026-04-13T10:00:00Z",
    },
  ],
  translationMemory: [
    {
      id: "tm-1",
      sourceNormalized: "hello world",
      bundleId: "bundle-a",
      segmentId: "seg-1",
      sourceText: "Hello world",
      targetText: "Olá mundo",
      createdAt: "2026-04-14T10:00:00Z",
      updatedAt: "2026-04-14T10:00:00Z",
    },
    {
      id: "tm-2",
      sourceNormalized: "good morning",
      bundleId: "bundle-b-archived",
      segmentId: "seg-2",
      sourceText: "Good morning",
      targetText: "Bon dia",
      createdAt: "2026-04-14T11:00:00Z",
      updatedAt: "2026-04-14T11:00:00Z",
    },
  ],
  // Note: dirHandles records contain FileSystemDirectoryHandle instances,
  // which can't be structured-cloned from a test page (the handle has
  // to come from a `showDirectoryPicker()` user gesture). Seed only the
  // primitive fields so the row exists; the v8 migration touches indexes
  // and keypaths, not handle contents.
  dirHandles: [
    {
      id: "lastOpened",
      handle: { __placeholder: true } as unknown,
      name: "test-folder",
      savedAt: "2026-04-15T10:00:00Z",
    },
  ],
} as const;

test.describe("Dexie v7 → v8 migration (spec-043 T-08)", () => {
  test("seeded v7 data survives upgrade and new v8 tables are empty", async ({
    page,
  }) => {
    // Land on the app to set origin to localhost:3001 so the next
    // IDB delete + raw-open targets the right partition.
    await page.goto("/skrebe");
    await page.waitForLoadState("networkidle");

    // Tear down whatever Dexie produced on load (v8 with empty tables)
    // and re-create the database at v7 with seed data. Anything Dexie
    // wrote in this load is discarded — we want the fresh-upgrade path.
    await page.evaluate(
      async ({ DB_NAME, V7_IDB_VERSION, V7_SCHEMA, SEED }) => {
        // Helper: wrap IDBRequest in a Promise so we can await it.
        const requestToPromise = <T>(req: IDBRequest<T>): Promise<T> =>
          new Promise((resolve, reject) => {
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
          });

        // 1. Close any open connections (Dexie's singleton may hold one
        //    from the initial app load) by deleting the database.
        await new Promise<void>((resolve, reject) => {
          const del = indexedDB.deleteDatabase(DB_NAME);
          del.onsuccess = () => resolve();
          del.onerror = () => reject(del.error);
          del.onblocked = () => {
            // Dexie holds an open connection — caller must reload after
            // closing it. We don't currently call db.close() from app
            // code, so fall through and let `onsuccess` resolve once
            // the connection drops on page navigation.
            console.warn("[migration-test] deleteDatabase blocked");
          };
        });

        // 2. Open at v7 (IDB schema 70 — Dexie's internal mapping) with
        //    onupgradeneeded creating each store/index.
        const v7Db = await new Promise<IDBDatabase>((resolve, reject) => {
          const open = indexedDB.open(DB_NAME, V7_IDB_VERSION);
          open.onupgradeneeded = () => {
            const db = open.result;
            for (const [name, { keyPath, indexes }] of Object.entries(
              V7_SCHEMA
            )) {
              const store = db.createObjectStore(name, { keyPath });
              for (const idx of indexes) {
                // Dexie compound index syntax `[a+b]` maps to IDB's
                // array keyPath form. Parse it back.
                if (idx.startsWith("[") && idx.endsWith("]")) {
                  const fields = idx.slice(1, -1).split("+");
                  store.createIndex(idx, fields);
                } else {
                  store.createIndex(idx, idx);
                }
              }
            }
          };
          open.onsuccess = () => resolve(open.result);
          open.onerror = () => reject(open.error);
        });

        // 3. Seed every store inside a single readwrite transaction.
        const storeNames = Object.keys(V7_SCHEMA);
        const tx = v7Db.transaction(storeNames, "readwrite");
        for (const [storeName, rows] of Object.entries(SEED)) {
          const store = tx.objectStore(storeName);
          for (const row of rows) {
            await requestToPromise(store.put(row));
          }
        }
        await new Promise<void>((resolve, reject) => {
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error);
        });
        v7Db.close();
      },
      { DB_NAME, V7_IDB_VERSION, V7_SCHEMA, SEED }
    );

    // 4. Reload the app — Dexie singleton sees v7 on disk, upgrades to v8.
    await page.reload();
    await page.waitForLoadState("networkidle");

    // 5. Open the upgraded database directly via raw IDB (don't rely
    //    on the Dexie singleton being exposed on window) and read every
    //    table back. We also collect the database version + objectStore
    //    list so the assertions can fail with a clear delta.
    const verification = await page.evaluate(
      async ({ DB_NAME }) => {
        const open = indexedDB.open(DB_NAME);
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          open.onsuccess = () => resolve(open.result);
          open.onerror = () => reject(open.error);
        });

        const readAll = (storeName: string): Promise<unknown[]> =>
          new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, "readonly");
            const store = tx.objectStore(storeName);
            const req = store.getAll();
            req.onsuccess = () => resolve(req.result as unknown[]);
            req.onerror = () => reject(req.error);
          });

        const storeNames = Array.from(db.objectStoreNames);
        const result: Record<string, unknown> = {
          version: db.version,
          storeNames,
        };

        for (const name of storeNames) {
          result[name] = await readAll(name);
        }

        db.close();
        return result;
      },
      { DB_NAME }
    );

    // 6. Assertions.
    expect(verification.version).toBe(V8_IDB_VERSION);
    expect(verification.storeNames).toEqual(
      expect.arrayContaining([
        "bundles",
        "userWords",
        "globalGlossary",
        "wordCorrections",
        "translationMemory",
        "dirHandles",
        "installedPresets",
        "catalogCache",
      ])
    );

    // Every seeded record is intact and field-equal to the seed.
    for (const [table, expected] of Object.entries(SEED)) {
      const actual = verification[table] as unknown[];
      expect(
        actual,
        `table ${table} should retain its v7 records after upgrade`
      ).toHaveLength(expected.length);
      // Sort by id (or meta.id for bundles) so order isn't a flake source.
      const sortKey = (r: Record<string, unknown>): string =>
        table === "bundles"
          ? ((r.meta as { id: string }).id ?? "")
          : ((r.id as string) ?? "");
      const sortedActual = [...(actual as Record<string, unknown>[])].sort(
        (a, b) => sortKey(a).localeCompare(sortKey(b))
      );
      const sortedExpected = [...expected].sort((a, b) =>
        sortKey(a as Record<string, unknown>).localeCompare(
          sortKey(b as Record<string, unknown>)
        )
      );
      expect(sortedActual).toMatchObject(sortedExpected);
    }

    // New v8 tables exist and are empty.
    expect(verification.installedPresets).toEqual([]);
    expect(verification.catalogCache).toEqual([]);
  });
});
