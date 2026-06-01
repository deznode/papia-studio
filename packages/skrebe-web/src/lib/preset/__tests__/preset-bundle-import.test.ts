import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PAPIA_DICTIONARY_VERSION } from "@papia/text-core";
import {
  commitPresetBundle,
  uniqueCollectionName,
} from "../preset-bundle-import";
import {
  PRESET_BUNDLE_KIND,
  PRESET_BUNDLE_VERSION,
  type PapiaPresetBundle,
} from "../preset-bundle-io";
import { db } from "@/lib/storage/db";

function makeBundle(
  overrides: Partial<PapiaPresetBundle> = {}
): PapiaPresetBundle {
  return {
    version: PRESET_BUNDLE_VERSION,
    kind: PRESET_BUNDLE_KIND,
    exportedAt: "2026-05-31T00:00:00.000Z",
    collection: {
      version: PAPIA_DICTIONARY_VERSION,
      name: "Fogo fieldwork",
      words: [
        { word: "minino", english: "child", pos: "noun", dialect: "badiu" },
        { word: "djuda", english: "to help", pos: "verb" },
        { word: "kaza", english: "house" },
      ],
    },
    glossary: [
      { id: "g-1", source: "child", targets: ["minino"], policy: "must" },
      { id: "g-2", source: "to help", targets: ["djuda"], policy: "should" },
      { id: "g-3", source: "house", targets: ["kaza"], policy: "avoid" },
    ],
    ...overrides,
  };
}

async function wipeDb(): Promise<void> {
  await db.collections.clear();
  await db.collectionEntries.clear();
  await db.globalGlossary.clear();
}

describe("commitPresetBundle — happy path", () => {
  beforeEach(async () => {
    await wipeDb();
  });
  afterEach(async () => {
    await wipeDb();
  });

  it("writes all three tables atomically and returns the right counts", async () => {
    const bundle = makeBundle();
    const result = await commitPresetBundle(bundle, new Set(), new Set(), db);

    expect(result.collectionEntriesAdded).toBe(3);
    expect(result.glossaryAdded).toBe(3);
    expect(result.glossarySkipped).toBe(0);
    expect(result.landingCollectionName).toBe("Fogo fieldwork");

    const writtenCollection = await db.collections
      .where("id")
      .equals(result.landingCollectionId)
      .first();
    expect(writtenCollection?.name).toBe("Fogo fieldwork");

    const writtenEntries = await db.collectionEntries
      .where("collectionId")
      .equals(result.landingCollectionId)
      .toArray();
    expect(writtenEntries).toHaveLength(3);
    expect(writtenEntries.every((e) => e.flags?.includes("needs-review"))).toBe(
      true
    );

    const writtenGlossary = await db.globalGlossary.toArray();
    expect(writtenGlossary).toHaveLength(3);
  });
});

describe("commitPresetBundle — skip-on-source merge (FR-008 AC + Risk 6)", () => {
  beforeEach(async () => {
    await wipeDb();
  });
  afterEach(async () => {
    await wipeDb();
  });

  it("skips glossary entries whose source already exists (case-insensitive)", async () => {
    const bundle = makeBundle();
    const result = await commitPresetBundle(
      bundle,
      // Pretend "Child" (different case) already exists on this device.
      new Set(["child"]),
      new Set(),
      db
    );

    expect(result.glossaryAdded).toBe(2); // "to help" + "house"
    expect(result.glossarySkipped).toBe(1); // "child"
    const writtenGlossary = await db.globalGlossary.toArray();
    expect(writtenGlossary).toHaveLength(2);
    expect(writtenGlossary.map((e) => e.source).sort()).toEqual([
      "house",
      "to help",
    ]);
  });

  it("dedupes within-bundle: two rows sharing source land once", async () => {
    const bundle = makeBundle({
      glossary: [
        { id: "g-1", source: "child", targets: ["minino"], policy: "must" },
        // Same source (case-folded), different policy — second should be skipped.
        { id: "g-2", source: "Child", targets: ["mininu"], policy: "should" },
      ],
    });
    const result = await commitPresetBundle(bundle, new Set(), new Set(), db);
    expect(result.glossaryAdded).toBe(1);
    expect(result.glossarySkipped).toBe(1);
  });

  it("never overwrites an existing entry with the same id", async () => {
    // Seed an entry that has the SAME id as the import.
    await db.globalGlossary.put({
      id: "g-1",
      source: "child",
      targets: ["LOCAL"],
      policy: "must",
    });
    const bundle = makeBundle({
      glossary: [
        // Same id but different content — must be skipped (source matches existing).
        { id: "g-1", source: "child", targets: ["mininu"], policy: "should" },
      ],
    });
    const result = await commitPresetBundle(
      bundle,
      new Set(["child"]),
      new Set(),
      db
    );
    expect(result.glossaryAdded).toBe(0);
    const existing = await db.globalGlossary.get("g-1");
    expect(existing?.targets).toEqual(["LOCAL"]); // unchanged
  });
});

describe("commitPresetBundle — atomic rollback (FR-008 AC + Risk 4)", () => {
  beforeEach(async () => {
    await wipeDb();
  });
  afterEach(async () => {
    await wipeDb();
  });

  it("rolls back ALL writes when the collection write throws", async () => {
    // Force a collision on the collections.add by pre-seeding the same id.
    // Since we can't predict the nanoid, the cleanest way to force a throw
    // is to pre-write a collection-entry that violates a constraint…
    // simpler: corrupt the collection name to an unsupported shape via a
    // proxy. Instead we trigger rollback by adding a duplicate entry id.

    // Pre-write a unique entry id.
    await db.collectionEntries.add({
      id: "fixed-entry-id",
      collectionId: "anything",
      word: "x",
      createdAt: 1,
    });

    // Now stub nanoid via a bundle whose entries we can collide with —
    // we'll force the rollback by mocking the second bulkAdd's first id.
    // Simpler approach: monkey-patch db.globalGlossary.bulkAdd to throw.
    const originalBulkAdd = db.globalGlossary.bulkAdd.bind(db.globalGlossary);
    let calls = 0;
    (db.globalGlossary as { bulkAdd: typeof originalBulkAdd }).bulkAdd = () => {
      calls++;
      throw new Error("forced rollback");
    };

    const bundle = makeBundle();
    await expect(
      commitPresetBundle(bundle, new Set(), new Set(), db)
    ).rejects.toThrow(/forced rollback/);

    // bulkAdd was called inside the transaction (1 call before throw).
    expect(calls).toBe(1);

    // Restore.
    (db.globalGlossary as { bulkAdd: typeof originalBulkAdd }).bulkAdd =
      originalBulkAdd;

    // Verify NOTHING from the bundle landed (collection + its entries
    // rolled back along with the failed glossary write).
    const allCollections = await db.collections.toArray();
    expect(
      allCollections.find((c) => c.name === "Fogo fieldwork")
    ).toBeUndefined();

    const allEntries = await db.collectionEntries.toArray();
    // Only the pre-seeded "fixed-entry-id" should remain.
    expect(allEntries.map((e) => e.id)).toEqual(["fixed-entry-id"]);
  });
});

describe("commitPresetBundle — collection name collision", () => {
  beforeEach(async () => {
    await wipeDb();
  });
  afterEach(async () => {
    await wipeDb();
  });

  it("suffixes (2), (3), … on name collisions", async () => {
    const bundle = makeBundle({
      collection: { ...makeBundle().collection, name: "Fogo fieldwork" },
    });
    // existingCollectionNames already contains the base + (2).
    const result = await commitPresetBundle(
      bundle,
      new Set(),
      new Set(["Fogo fieldwork", "Fogo fieldwork (2)"]),
      db
    );
    expect(result.landingCollectionName).toBe("Fogo fieldwork (3)");

    const written = await db.collections
      .where("id")
      .equals(result.landingCollectionId)
      .first();
    expect(written?.name).toBe("Fogo fieldwork (3)");
  });
});

describe("uniqueCollectionName", () => {
  it("returns the base name when unique", () => {
    expect(uniqueCollectionName("foo", new Set())).toBe("foo");
  });

  it("trims surrounding whitespace", () => {
    expect(uniqueCollectionName("  foo  ", new Set())).toBe("foo");
  });

  it("falls back to a default when base is empty", () => {
    expect(uniqueCollectionName("", new Set())).toBe("Imported bundle");
    expect(uniqueCollectionName("   ", new Set())).toBe("Imported bundle");
  });

  it("walks (2), (3), … until a free slot is found", () => {
    expect(
      uniqueCollectionName("foo", new Set(["foo", "foo (2)", "foo (3)"]))
    ).toBe("foo (4)");
  });
});
