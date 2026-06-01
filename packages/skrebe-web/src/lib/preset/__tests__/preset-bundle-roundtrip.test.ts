import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PAPIA_DICTIONARY_VERSION } from "@papia/text-core";
import {
  PRESET_BUNDLE_KIND,
  PRESET_BUNDLE_VERSION,
  formatPresetBundle,
  parsePresetBundle,
  type PapiaPresetBundle,
} from "../preset-bundle-io";
import { commitPresetBundle } from "../preset-bundle-import";
import { db } from "@/lib/storage/db";

/**
 * Spec 049 T-24 — Export → import → re-export integrity.
 *
 * Asserts the second `formatPresetBundle` output is equivalent to the
 * first modulo `exportedAt` + nanoid regeneration (so: same envelope,
 * same collection word count + content, same glossary count + content).
 */

async function wipeDb(): Promise<void> {
  await db.collections.clear();
  await db.collectionEntries.clear();
  await db.globalGlossary.clear();
}

const COLLECTION_NAME = "Fogo fieldwork";

const ORIGINAL_BUNDLE_JSON = JSON.stringify({
  version: PRESET_BUNDLE_VERSION,
  kind: PRESET_BUNDLE_KIND,
  exportedAt: "2026-05-31T00:00:00.000Z",
  collection: {
    version: PAPIA_DICTIONARY_VERSION,
    name: COLLECTION_NAME,
    words: [
      {
        word: "minino",
        english: "child",
        pos: "noun",
        dialect: "badiu",
        example: "kel minino li",
      },
      { word: "djuda", english: "to help", pos: "verb" },
      { word: "kaza", english: "house", pos: "noun", notes: "core noun" },
    ],
  },
  glossary: [
    {
      id: "g-1",
      source: "child",
      targets: ["minino"],
      policy: "must",
      notes: "core",
    },
    {
      id: "g-2",
      source: "to help",
      targets: ["djuda", "ajuda"],
      policy: "should",
    },
    { id: "g-3", source: "house", targets: ["kaza"], policy: "avoid" },
  ],
});

describe("preset-bundle round-trip integrity (T-24)", () => {
  beforeEach(async () => {
    await wipeDb();
  });
  afterEach(async () => {
    await wipeDb();
  });

  it("export → import → re-export is equivalent (modulo exportedAt + nanoid)", async () => {
    // 1. Parse the original (simulates a user picking the file).
    const parsed = parsePresetBundle(ORIGINAL_BUNDLE_JSON);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    // 2. Commit the bundle atomically. Empty existingSources + names so
    //    every entry lands and the collection keeps its original name.
    const commitResult = await commitPresetBundle(
      parsed.value,
      new Set(),
      new Set(),
      db
    );
    expect(commitResult.collectionEntriesAdded).toBe(3);
    expect(commitResult.glossaryAdded).toBe(3);
    expect(commitResult.glossarySkipped).toBe(0);

    // 3. Re-read the persisted state from Dexie.
    const persistedEntries = await db.collectionEntries
      .where("collectionId")
      .equals(commitResult.landingCollectionId)
      .toArray();
    const persistedGlossary = await db.globalGlossary.toArray();

    // Deterministic ordering: oldest-first by createdAt then id.
    persistedEntries.sort(
      (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)
    );
    persistedGlossary.sort((a, b) => a.source.localeCompare(b.source));

    // 4. Re-export.
    const reExported = formatPresetBundle(
      {
        name: commitResult.landingCollectionName,
        entries: persistedEntries,
      },
      persistedGlossary,
      { exportedAt: "2026-06-01T00:00:00.000Z" }
    );
    const reParsed = parsePresetBundle(reExported);
    expect(reParsed.ok).toBe(true);
    if (!reParsed.ok) return;

    // 5. Equivalence assertions.
    const a = parsed.value;
    const b = reParsed.value;

    // Envelope kind + version match.
    expect(b.kind).toBe(a.kind);
    expect(b.version).toBe(a.version);

    // Collection same shape.
    expect(b.collection.name).toBe(a.collection.name);
    expect(b.collection.words).toHaveLength(a.collection.words.length);

    // Same word content (order-invariant comparison since the persist
    // re-sort + nanoid-keyed Dexie storage doesn't preserve original
    // insertion order beyond the createdAt grouping). Compare canonical
    // shape per word.
    const sortByWord = <T extends { word: string }>(arr: T[]): T[] =>
      [...arr].sort((x, y) => x.word.localeCompare(y.word));
    expect(sortByWord(b.collection.words)).toEqual(
      sortByWord(a.collection.words)
    );

    // Same glossary count.
    expect(b.glossary).toHaveLength(a.glossary.length);

    // Same glossary content modulo `id` (nanoid is regenerated on commit
    // to avoid id-collisions on the local device). Strip `id` from both
    // sides before comparing.
    const stripId = (e: PapiaPresetBundle["glossary"][number]) => {
      const { id: _id, ...rest } = e;
      void _id;
      return rest;
    };
    const sortBySource = <T extends { source: string }>(arr: T[]): T[] =>
      [...arr].sort((x, y) => x.source.localeCompare(y.source));
    expect(sortBySource(b.glossary).map(stripId)).toEqual(
      sortBySource(a.glossary).map(stripId)
    );

    // All 3 policies are present in the round-trip.
    const policies = new Set(b.glossary.map((g) => g.policy));
    expect(policies).toEqual(new Set(["must", "should", "avoid"]));
  });
});
