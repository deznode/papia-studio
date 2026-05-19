/**
 * settingsService tests — covers the marketplace settings surface end-to-end
 * via fake-indexeddb so we exercise the real Dexie write path
 * (spec-043 T-16, T-20).
 */

import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/storage/db";
import { settingsService } from "./settingsService";

beforeEach(async () => {
  await db.userPreferences.clear();
});

afterEach(async () => {
  await db.userPreferences.clear();
});

describe("settingsService.presetPriorityOrder", () => {
  it("returns [] when unset", async () => {
    expect(await settingsService.getPresetPriorityOrder()).toEqual([]);
  });

  it("round-trips an order through Dexie", async () => {
    await settingsService.setPresetPriorityOrder(["a", "b", "c"]);
    expect(await settingsService.getPresetPriorityOrder()).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("treats a non-array stored value as unset", async () => {
    // Simulate a legacy / corrupt row by writing directly.
    await db.userPreferences.put({
      key: "presetPriorityOrder",
      value: "not-an-array",
      updatedAt: Date.now(),
    });
    expect(await settingsService.getPresetPriorityOrder()).toEqual([]);
  });
});

describe("settingsService.marketplaceOnboardedAt", () => {
  it("returns null when unset", async () => {
    expect(await settingsService.getMarketplaceOnboardedAt()).toBeNull();
  });

  it("round-trips a number through Dexie", async () => {
    await settingsService.setMarketplaceOnboardedAt(1_700_000_000_000);
    expect(await settingsService.getMarketplaceOnboardedAt()).toBe(
      1_700_000_000_000
    );
  });

  it("setMarketplaceOnboardedAt(null) clears the flag", async () => {
    await settingsService.setMarketplaceOnboardedAt(1_700_000_000_000);
    await settingsService.setMarketplaceOnboardedAt(null);
    expect(await settingsService.getMarketplaceOnboardedAt()).toBeNull();
  });

  it("treats a non-number stored value as null", async () => {
    // Defensive: a future schema migration / hand-edit shouldn't crash the
    // gate logic — we just fall back to "never onboarded".
    await db.userPreferences.put({
      key: "marketplaceOnboardedAt",
      value: "not-a-number",
      updatedAt: Date.now(),
    });
    expect(await settingsService.getMarketplaceOnboardedAt()).toBeNull();
  });

  it("delete is independent of presetPriorityOrder", async () => {
    await settingsService.setPresetPriorityOrder(["x"]);
    await settingsService.setMarketplaceOnboardedAt(42);
    await settingsService.setMarketplaceOnboardedAt(null);
    // Priority order survives an onboarding clear.
    expect(await settingsService.getPresetPriorityOrder()).toEqual(["x"]);
    expect(await settingsService.getMarketplaceOnboardedAt()).toBeNull();
  });
});
