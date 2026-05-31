/**
 * translationContextService tests — covers the spec-049 T-10 surface
 * (get/add/remove/prune) end-to-end against fake-indexeddb so we exercise
 * the real Dexie write path and the RMW transaction that prevents
 * add+remove races on the shared `userPreferences.translationContextCollections`
 * row.
 */

import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/storage/db";
import { translationContextService } from "../translation-context";

beforeEach(async () => {
  await db.userPreferences.clear();
});

afterEach(async () => {
  await db.userPreferences.clear();
});

describe("translationContextService.getEnabledIds", () => {
  it("returns [] when the key is absent", async () => {
    expect(await translationContextService.getEnabledIds()).toEqual([]);
  });

  it("returns the persisted array", async () => {
    await db.userPreferences.put({
      key: "translationContextCollections",
      value: ["col-a", "col-b"],
      updatedAt: Date.now(),
    });
    expect(await translationContextService.getEnabledIds()).toEqual([
      "col-a",
      "col-b",
    ]);
  });

  it("treats a non-array stored value as empty (defensive)", async () => {
    await db.userPreferences.put({
      key: "translationContextCollections",
      value: "not-an-array",
      updatedAt: Date.now(),
    });
    expect(await translationContextService.getEnabledIds()).toEqual([]);
  });
});

describe("translationContextService.add", () => {
  it("appends to an empty list", async () => {
    await translationContextService.add("col-a");
    expect(await translationContextService.getEnabledIds()).toEqual(["col-a"]);
  });

  it("appends to an existing list", async () => {
    await translationContextService.add("col-a");
    await translationContextService.add("col-b");
    expect(await translationContextService.getEnabledIds()).toEqual([
      "col-a",
      "col-b",
    ]);
  });

  it("is idempotent — adding the same id twice yields one entry", async () => {
    await translationContextService.add("col-a");
    await translationContextService.add("col-a");
    expect(await translationContextService.getEnabledIds()).toEqual(["col-a"]);
  });
});

describe("translationContextService.remove", () => {
  it("removes a present id", async () => {
    await translationContextService.add("col-a");
    await translationContextService.add("col-b");
    await translationContextService.remove("col-a");
    expect(await translationContextService.getEnabledIds()).toEqual(["col-b"]);
  });

  it("is a no-op when the id is absent", async () => {
    await translationContextService.add("col-a");
    await translationContextService.remove("does-not-exist");
    expect(await translationContextService.getEnabledIds()).toEqual(["col-a"]);
  });

  it("leaves an empty array when the last id is removed", async () => {
    await translationContextService.add("col-a");
    await translationContextService.remove("col-a");
    expect(await translationContextService.getEnabledIds()).toEqual([]);
  });
});

describe("translationContextService.prune", () => {
  it("drops orphan ids that are no longer present in currentIds", async () => {
    await translationContextService.add("col-a");
    await translationContextService.add("col-b");
    await translationContextService.add("col-c");

    await translationContextService.prune(["col-a", "col-c"]);

    expect(await translationContextService.getEnabledIds()).toEqual([
      "col-a",
      "col-c",
    ]);
  });

  it("is idempotent — running twice produces the same result", async () => {
    await translationContextService.add("col-a");
    await translationContextService.add("col-b");

    await translationContextService.prune(["col-a"]);
    await translationContextService.prune(["col-a"]);

    expect(await translationContextService.getEnabledIds()).toEqual(["col-a"]);
  });

  it("is a no-op when every stored id is still present", async () => {
    await translationContextService.add("col-a");
    await translationContextService.add("col-b");

    await translationContextService.prune(["col-a", "col-b", "col-c"]);

    expect(await translationContextService.getEnabledIds()).toEqual([
      "col-a",
      "col-b",
    ]);
  });

  it("clears the list when no current id matches", async () => {
    await translationContextService.add("col-a");
    await translationContextService.add("col-b");

    await translationContextService.prune([]);

    expect(await translationContextService.getEnabledIds()).toEqual([]);
  });
});

describe("translationContextService — concurrent RMW safety", () => {
  it("preserves both writes when add() and add() race", async () => {
    // Without a serialising transaction, two parallel read-modify-write
    // calls would race on the same userPreferences row and one write would
    // clobber the other. Dexie transactions serialise access to the key
    // (Risk 4 mitigation in plan.md).
    await Promise.all([
      translationContextService.add("col-a"),
      translationContextService.add("col-b"),
    ]);

    const ids = await translationContextService.getEnabledIds();
    expect(ids.sort()).toEqual(["col-a", "col-b"]);
  });

  it("does not leave an orphan when remove() races with the only add()", async () => {
    // Seed with one id then race add(new) + remove(existing). Both writes
    // must commit (different ids).
    await translationContextService.add("col-existing");

    await Promise.all([
      translationContextService.add("col-new"),
      translationContextService.remove("col-existing"),
    ]);

    const ids = await translationContextService.getEnabledIds();
    expect(ids).toEqual(["col-new"]);
  });
});
