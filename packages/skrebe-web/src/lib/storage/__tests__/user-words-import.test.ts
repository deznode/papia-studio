/**
 * Spec 048 / T-28 (FR-015): `UserWordService.importJSON` must write
 * `flags: ["needs-review"]` on every imported row so the editor's
 * word-list panel triages new arrivals identically to the dictionary
 * workbench's collection-entry import path.
 *
 * Spec 052 W3/T-18: the storage backing for `UserWordService` moved
 * from `db.userWords` to `db.collectionEntries` filtered to the default
 * "My words" collection (Dexie v11). The FR-015 invariant survives the
 * migration — this test now reads back from `db.collectionEntries`.
 */
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db, DEFAULT_COLLECTION_ID } from "../db";
import { UserWordService } from "../user-words";

async function clearMyWords() {
  await db.collectionEntries
    .where("collectionId")
    .equals(DEFAULT_COLLECTION_ID)
    .delete();
}

beforeEach(async () => {
  await clearMyWords();
});

afterEach(async () => {
  await clearMyWords();
});

describe("UserWordService.importJSON — FR-015 flags", () => {
  it("stamps `needs-review` on every row that had no flags", async () => {
    const payload = JSON.stringify([
      { word: "kumida", english: "food" },
      { word: "papia", english: "speak" },
    ]);
    const count = await UserWordService.importJSON(payload);
    expect(count).toBe(2);
    const rows = await db.collectionEntries
      .where("collectionId")
      .equals(DEFAULT_COLLECTION_ID)
      .toArray();
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.flags).toEqual(["needs-review"]);
    }
  });

  it("merges (de-dupes) when the payload already carries flags", async () => {
    const payload = JSON.stringify([
      { word: "kumida", english: "food", flags: ["ocr-artifact"] },
      { word: "papia", english: "speak", flags: ["needs-review"] },
    ]);
    await UserWordService.importJSON(payload);
    const rows = await db.collectionEntries
      .where("collectionId")
      .equals(DEFAULT_COLLECTION_ID)
      .toArray();
    const kumida = rows.find((r) => r.word === "kumida");
    const papia = rows.find((r) => r.word === "papia");
    // Both end up with needs-review + their existing flags, de-duped.
    expect(kumida?.flags?.sort()).toEqual(
      ["needs-review", "ocr-artifact"].sort()
    );
    expect(papia?.flags).toEqual(["needs-review"]);
  });

  it("ignores rows with no word but still flags the survivors", async () => {
    const payload = JSON.stringify([
      { word: "kumida", english: "food" },
      { english: "orphan" },
      { word: "", english: "empty" },
    ]);
    const count = await UserWordService.importJSON(payload);
    expect(count).toBe(1);
    const row = (
      await db.collectionEntries
        .where("collectionId")
        .equals(DEFAULT_COLLECTION_ID)
        .toArray()
    )[0];
    expect(row?.flags).toEqual(["needs-review"]);
  });
});
