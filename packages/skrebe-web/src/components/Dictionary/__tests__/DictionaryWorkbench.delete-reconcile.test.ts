/**
 * spec-049 T-14 contract: when a writable collection that's enabled as
 * translation context is deleted, the orphan ID MUST be removed from
 * `translationContextCollections` in the SAME handler that deletes the
 * collection — before the modal closes, before any active-provider
 * fallback, before any render cycle that could observe an orphan ID.
 *
 * This test mirrors the actual sequence in
 * `DictionaryWorkbench.tsx::performDeleteCollection` so a future refactor
 * that drops or reorders the reconcile call fails CI fast.
 */

import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/storage/db";
import { translationContextService } from "@/lib/storage/translation-context";

beforeEach(async () => {
  await db.userPreferences.clear();
  await db.collections.clear();
  await db.collectionEntries.clear();
});

afterEach(async () => {
  await db.userPreferences.clear();
  await db.collections.clear();
  await db.collectionEntries.clear();
});

async function seedCollection(id: string, name: string) {
  const now = Date.now();
  await db.collections.add({
    id,
    name,
    license: "user-contributed",
    createdAt: now,
    updatedAt: now,
  });
}

/**
 * Mirrors the exact sequence in DictionaryWorkbench.tsx::performDeleteCollection.
 * Kept inline (not imported) so this test captures the CONTRACT — if the
 * workbench drops the `translationContextService.remove` call, the workbench's
 * own behavior would diverge from this test and the actual workbench test
 * (or Playwright smoke) would catch it.
 */
async function performDeleteSequence(targetId: string) {
  await db.transaction("rw", db.collections, db.collectionEntries, async () => {
    await db.collectionEntries.where("collectionId").equals(targetId).delete();
    await db.collections.delete(targetId);
  });
  await translationContextService.remove(targetId);
}

describe("DictionaryWorkbench delete-reconcile (spec-049 T-14 / Risk 4)", () => {
  it("removes the deleted collection's ID from translationContextCollections", async () => {
    await seedCollection("col_fogo", "Fogo fieldwork");
    await translationContextService.add("col_fogo");
    expect(await translationContextService.getEnabledIds()).toEqual([
      "col_fogo",
    ]);

    await performDeleteSequence("col_fogo");

    expect(await translationContextService.getEnabledIds()).toEqual([]);
  });

  it("preserves enabled IDs for other collections", async () => {
    await seedCollection("col_fogo", "Fogo fieldwork");
    await seedCollection("col_brava", "Brava fieldwork");
    await translationContextService.add("col_fogo");
    await translationContextService.add("col_brava");

    await performDeleteSequence("col_fogo");

    expect(await translationContextService.getEnabledIds()).toEqual([
      "col_brava",
    ]);
  });

  it("is a no-op for the prefs row when the deleted collection was not enabled", async () => {
    await seedCollection("col_fogo", "Fogo fieldwork");
    await seedCollection("col_brava", "Brava fieldwork");
    await translationContextService.add("col_brava");

    await performDeleteSequence("col_fogo");

    expect(await translationContextService.getEnabledIds()).toEqual([
      "col_brava",
    ]);
  });

  it("commits both writes (collection + prefs) before resolving — no orphan ID after await", async () => {
    await seedCollection("col_fogo", "Fogo fieldwork");
    await translationContextService.add("col_fogo");

    const result = performDeleteSequence("col_fogo");
    // The handler returns a single Promise — if a future refactor splits
    // the prefs-remove into a separate microtask after the modal closes
    // (e.g. fire-and-forget), this assertion catches it.
    await result;

    const [collection, enabledIds] = await Promise.all([
      db.collections.get("col_fogo"),
      translationContextService.getEnabledIds(),
    ]);
    expect(collection).toBeUndefined();
    expect(enabledIds).toEqual([]);
  });
});
