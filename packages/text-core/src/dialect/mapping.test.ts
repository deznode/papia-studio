/**
 * Dialect Mapping Tests
 *
 * Covers the helpers in `mapping.ts` plus the two filter variants:
 * - `filterByDialect<T>` — generic, used by `MergedWordEntry` callers
 * - `filterWordEntriesByDialect` — specialized for v2 `WordEntry[]` (per ADR-0011)
 */

import { describe, it, expect } from "vitest";
import {
  variantToPreference,
  preferenceToVariant,
  preferenceToWordlistDialects,
  isDialectCompatible,
  filterByDialect,
  filterWordEntriesByDialect,
  type Dialect,
} from "./mapping.js";
import { getEntries, type WordEntry } from "../alupec/wordlist.js";

// Synthetic minimal `{ dialect: Dialect }` records used to test the generic
// filterByDialect against a fixture shaped like MergedWordEntry (un-typed by
// design per ADR-0011).
type DialectShaped = { dialect: Dialect; word: string };
const synthetic: DialectShaped[] = [
  { dialect: "badiu", word: "fidju" },
  { dialect: "sanpajudu", word: "fidj" },
  { dialect: "common", word: "kasa" },
  { dialect: "badiu", word: "mudjer" },
];

describe("variantToPreference", () => {
  it("maps Sotavento to sotavento", () => {
    expect(variantToPreference("Sotavento")).toBe("sotavento");
  });
  it("maps Barlavento to barlavento", () => {
    expect(variantToPreference("Barlavento")).toBe("barlavento");
  });
});

describe("preferenceToVariant", () => {
  it("maps sotavento to Sotavento", () => {
    expect(preferenceToVariant("sotavento")).toBe("Sotavento");
  });
  it("maps barlavento to Barlavento", () => {
    expect(preferenceToVariant("barlavento")).toBe("Barlavento");
  });
  it("defaults general to Sotavento", () => {
    expect(preferenceToVariant("general")).toBe("Sotavento");
  });
});

describe("preferenceToWordlistDialects", () => {
  it("includes badiu+common for 'sotavento'", () => {
    expect(preferenceToWordlistDialects("sotavento").sort()).toEqual([
      "badiu",
      "common",
    ]);
  });
  it("includes sanpajudu+common for 'barlavento'", () => {
    expect(preferenceToWordlistDialects("barlavento").sort()).toEqual([
      "common",
      "sanpajudu",
    ]);
  });
  it("includes all three for 'general'", () => {
    expect(preferenceToWordlistDialects("general").sort()).toEqual([
      "badiu",
      "common",
      "sanpajudu",
    ]);
  });
});

describe("isDialectCompatible", () => {
  it("returns true for any dialect when preference is 'general'", () => {
    expect(isDialectCompatible("badiu", "general")).toBe(true);
    expect(isDialectCompatible("sanpajudu", "general")).toBe(true);
    expect(isDialectCompatible("common", "general")).toBe(true);
  });

  it("returns true for 'common' regardless of preference", () => {
    expect(isDialectCompatible("common", "sotavento")).toBe(true);
    expect(isDialectCompatible("common", "barlavento")).toBe(true);
  });

  it("matches badiu↔sotavento and sanpajudu↔barlavento", () => {
    expect(isDialectCompatible("badiu", "sotavento")).toBe(true);
    expect(isDialectCompatible("sanpajudu", "barlavento")).toBe(true);
  });

  it("rejects badiu↔barlavento and sanpajudu↔sotavento", () => {
    expect(isDialectCompatible("badiu", "barlavento")).toBe(false);
    expect(isDialectCompatible("sanpajudu", "sotavento")).toBe(false);
  });
});

describe("filterByDialect (generic)", () => {
  it("returns all entries when preference is 'general'", () => {
    const out = filterByDialect(synthetic, "general");
    expect(out).toEqual(synthetic);
  });

  it("returns badiu+common for 'sotavento'", () => {
    const out = filterByDialect(synthetic, "sotavento");
    expect(out.map((e) => e.word).sort()).toEqual(["fidju", "kasa", "mudjer"]);
  });

  it("returns sanpajudu+common for 'barlavento'", () => {
    const out = filterByDialect(synthetic, "barlavento");
    expect(out.map((e) => e.word).sort()).toEqual(["fidj", "kasa"]);
  });

  it("does not mutate the input array", () => {
    const before = [...synthetic];
    filterByDialect(synthetic, "sotavento");
    expect(synthetic).toEqual(before);
  });
});

describe("filterWordEntriesByDialect (v2 WordEntry[])", () => {
  const entries = getEntries() as WordEntry[];

  it("returns all entries when preference is 'general'", () => {
    expect(filterWordEntriesByDialect(entries, "general").length).toBe(
      entries.length
    );
  });

  it("returns >0 entries for 'sotavento'", () => {
    // sotavento → badiu + common; v2 has 2,093 badiu + 1,095 common entries.
    expect(
      filterWordEntriesByDialect(entries, "sotavento").length
    ).toBeGreaterThan(0);
  });

  it("returns >0 entries for 'barlavento' (was 0 in v1 schema)", () => {
    // Critical AC: in v1 there were no entries with `dialect: 'sanpajudu'` and
    // no per-bucket variants, so filtering by barlavento returned 0. v2's
    // dialect_variants.sanpajudu populates the barlavento path through the
    // variants criterion, so this MUST be >0.
    expect(
      filterWordEntriesByDialect(entries, "barlavento").length
    ).toBeGreaterThan(0);
  });

  it("includes all entries with dialect='common' under any preference", () => {
    const commonCount = entries.filter((e) => e.dialect === "common").length;
    const sotavento = filterWordEntriesByDialect(entries, "sotavento");
    const barlavento = filterWordEntriesByDialect(entries, "barlavento");
    expect(sotavento.filter((e) => e.dialect === "common").length).toBe(
      commonCount
    );
    expect(barlavento.filter((e) => e.dialect === "common").length).toBe(
      commonCount
    );
  });

  it("includes entries whose sanpajudu bucket is non-empty under 'barlavento' even if parent dialect is not sanpajudu", () => {
    const withSanpajuduVariants = entries.filter(
      (e) =>
        e.dialect_variants.sanpajudu.length > 0 && e.dialect !== "sanpajudu"
    );
    if (withSanpajuduVariants.length === 0) return; // sanity escape
    const out = filterWordEntriesByDialect(entries, "barlavento");
    for (const sample of withSanpajuduVariants.slice(0, 3)) {
      expect(out.some((e) => e.word === sample.word)).toBe(true);
    }
  });

  it("excludes badiu-only entries with no sanpajudu variants under 'barlavento'", () => {
    const badiuOnly = entries.filter(
      (e) =>
        e.dialect === "badiu" &&
        e.dialect_variants.sanpajudu.length === 0 &&
        e.dialect_variants.badiu.length === 0
    );
    if (badiuOnly.length === 0) return;
    const out = filterWordEntriesByDialect(entries, "barlavento");
    const outWords = new Set(out.map((e) => e.word));
    // None of these badiu-only entries should be in barlavento-filtered output.
    expect(badiuOnly.slice(0, 5).every((e) => !outWords.has(e.word))).toBe(
      true
    );
  });

  it("does not mutate the input array", () => {
    const lengthBefore = entries.length;
    filterWordEntriesByDialect(entries, "sotavento");
    expect(entries.length).toBe(lengthBefore);
  });
});
