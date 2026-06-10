// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { SETTINGS_CATEGORIES, mobileGroups } from "../settingsIa";

describe("settingsIa", () => {
  it("defines exactly the four redesign categories in order", () => {
    expect(SETTINGS_CATEGORIES.map((c) => c.id)).toEqual([
      "appearance",
      "editor",
      "translation",
      "advanced",
    ]);
  });

  it("tags Translation & AI with the demo badge", () => {
    const t = SETTINGS_CATEGORIES.find((c) => c.id === "translation");
    expect(t?.badge).toBe("Demo");
  });

  it("groups categories into General and Power for mobile home", () => {
    expect(mobileGroups.map((g) => g.title)).toEqual(["General", "Power"]);
    expect(mobileGroups[0]?.categoryIds).toEqual(["appearance", "editor"]);
    expect(mobileGroups[1]?.categoryIds).toEqual(["translation", "advanced"]);
  });
});
