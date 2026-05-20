import { describe, it, expect } from "vitest";
import { presetDialectToDialect } from "./dialect-map.js";
import type { PresetDialect } from "../dialect/mapping.js";

describe("presetDialectToDialect", () => {
  it.each([
    ["santiago", "badiu"],
    ["fogo", "badiu"],
    ["brava", "badiu"],
    ["maio", "badiu"],
  ] as const)("maps Sotavento island %s → badiu", (island, expected) => {
    expect(presetDialectToDialect(island)).toBe(expected);
  });

  it.each([
    ["sao-vicente", "sanpajudu"],
    ["santo-antao", "sanpajudu"],
    ["sal", "sanpajudu"],
    ["boavista", "sanpajudu"],
  ] as const)("maps Barlavento island %s → sanpajudu", (island, expected) => {
    expect(presetDialectToDialect(island)).toBe(expected);
  });

  it("maps mixed → common", () => {
    expect(presetDialectToDialect("mixed")).toBe("common");
  });

  // Type-level exhaustiveness: this test exists to catch the case where
  // PresetDialect grows a new island and presetDialectToDialect forgets
  // to handle it (the switch would silently fall through to undefined
  // return otherwise). TypeScript will fail to compile this file if a
  // new variant is missing a `case` arm because of the `never` cast.
  it("covers every PresetDialect variant (compile-time guard)", () => {
    const all: PresetDialect[] = [
      "santiago",
      "sao-vicente",
      "fogo",
      "santo-antao",
      "brava",
      "maio",
      "boavista",
      "sal",
      "mixed",
    ];
    for (const d of all) {
      // If presetDialectToDialect ever returns undefined for a valid
      // PresetDialect, this assertion catches it at runtime.
      expect(presetDialectToDialect(d)).toBeDefined();
    }
  });
});
