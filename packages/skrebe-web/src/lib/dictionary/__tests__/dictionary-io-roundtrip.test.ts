/**
 * Spec 048 / T-27: round-trip stability for `dictionary-io`.
 *
 * Export a fixture collection (10+ entries with edge-case fields) →
 * parse it back → assert the resulting `CollectionEntryInput[]` matches
 * the source content-wise. `id` is intentionally NOT compared (regenerated
 * on import per FR-011 spec wording: "id's regenerated, all other fields
 * preserved").
 *
 * Both CSV and JSON paths exercise the same fixture so any future
 * drift between the two serializers is caught.
 */
import { describe, expect, it } from "vitest";
import {
  formatCollectionCSV,
  formatCollectionJSON,
  parseCollectionCSV,
  parseCollectionJSON,
  type CollectionEntryInput,
} from "../dictionary-io";
import type { CollectionEntry } from "@/lib/storage/db";

const FIXTURE_NAME = "Brava fieldwork";

const FIXTURE: CollectionEntry[] = [
  {
    id: "r01",
    collectionId: "c1",
    word: "kumida",
    english: "food",
    pos: "noun",
    dialect: "common",
    example: "N gosta di kumida.",
    notes: "high frequency",
    createdAt: 1,
  },
  {
    id: "r02",
    collectionId: "c1",
    word: "papia",
    english: 'to speak; literally "to chat"',
    pos: "verb",
    dialect: "badiu",
    createdAt: 2,
  },
  {
    id: "r03",
    collectionId: "c1",
    word: "krioulu",
    english: "Cape Verdean Creole, our language",
    createdAt: 3,
  },
  {
    id: "r04",
    collectionId: "c1",
    word: "fartura",
    english: "abundance",
    pos: "noun",
    dialect: "sanpajudu",
    notes: "tied to harvest festivals",
    createdAt: 4,
  },
  {
    id: "r05",
    collectionId: "c1",
    word: "morabeza",
    english: "Cape Verdean hospitality — a defining cultural value",
    pos: "noun",
    example: "Brava ten morabeza dimas.",
    createdAt: 5,
  },
  {
    id: "r06",
    collectionId: "c1",
    word: "tradução",
    english: "translation (loanword)",
    pos: "noun",
    notes: "multi-byte chars; loanword from PT",
    createdAt: 6,
  },
  {
    id: "r07",
    collectionId: "c1",
    word: "djunto",
    english: "together",
    pos: "adv",
    dialect: "common",
    createdAt: 7,
  },
  {
    id: "r08",
    collectionId: "c1",
    word: "ka",
    english: "no; not",
    pos: "adv",
    dialect: "common",
    createdAt: 8,
  },
  {
    id: "r09",
    collectionId: "c1",
    word: "txeu",
    english: "many; a lot",
    pos: "adv",
    createdAt: 9,
  },
  {
    id: "r10",
    collectionId: "c1",
    word: "kel",
    english: "that, those",
    pos: "pron",
    createdAt: 10,
  },
  {
    id: "r11",
    collectionId: "c1",
    word: "amdjer",
    english: "woman",
    pos: "noun",
    dialect: "badiu",
    example: "Kel amdjer e nha mai.",
    createdAt: 11,
  },
  {
    id: "r12",
    collectionId: "c1",
    word: "n'es",
    english: "in these (contraction; carries a literal apostrophe)",
    pos: "prep",
    notes: 'fields with apostrophes "and" embedded quotes',
    createdAt: 12,
  },
  {
    id: "r13",
    collectionId: "c1",
    word: "djuda",
    english: "to help",
    pos: "verb",
    // Multi-line `example` (LF) and `notes` (CRLF) — the exporter quotes
    // any field containing \n or \r, so the parser MUST preserve embedded
    // line breaks across record boundaries instead of splitting the row.
    example: "N pidi djuda.\nE djuda-m.",
    notes: "fieldwork note line 1\r\nfieldwork note line 2",
    createdAt: 13,
  },
];

/** Strip id + collectionId + createdAt so equality compares only payload fields. */
function payloadOnly(entry: CollectionEntry): CollectionEntryInput {
  return {
    word: entry.word,
    english: entry.english ?? "",
    ...(entry.pos !== undefined ? { pos: entry.pos } : {}),
    ...(entry.dialect !== undefined ? { dialect: entry.dialect } : {}),
    ...(entry.example !== undefined ? { example: entry.example } : {}),
    ...(entry.notes !== undefined ? { notes: entry.notes } : {}),
  };
}

describe("dictionary-io round-trip — CSV", () => {
  it("round-trips a 12-entry fixture without losing fields", () => {
    const csv = formatCollectionCSV(FIXTURE);
    const { valid, skipped } = parseCollectionCSV(csv);
    expect(skipped).toEqual([]);
    expect(valid).toHaveLength(FIXTURE.length);
    FIXTURE.forEach((entry, i) => {
      expect(valid[i]).toEqual(payloadOnly(entry));
    });
  });

  it("preserves embedded commas, quotes, and apostrophes", () => {
    const csv = formatCollectionCSV(FIXTURE);
    expect(csv).toContain('"to speak; literally ""to chat"""');
    expect(csv).toContain('"Cape Verdean Creole, our language"');
    expect(csv).toContain('"fields with apostrophes ""and"" embedded quotes"');
  });
});

describe("dictionary-io round-trip — JSON", () => {
  it("round-trips the same fixture without losing fields", () => {
    const json = formatCollectionJSON({ name: FIXTURE_NAME, entries: FIXTURE });
    const { name, valid, skipped } = parseCollectionJSON(json);
    expect(name).toBe(FIXTURE_NAME);
    expect(skipped).toEqual([]);
    expect(valid).toHaveLength(FIXTURE.length);
    FIXTURE.forEach((entry, i) => {
      expect(valid[i]).toEqual(payloadOnly(entry));
    });
  });

  it("multi-byte characters survive a JSON round-trip", () => {
    const json = formatCollectionJSON({ name: FIXTURE_NAME, entries: FIXTURE });
    expect(json).toContain("tradução");
    const { valid } = parseCollectionJSON(json);
    const tradRow = valid.find((v) => v.word === "tradução");
    expect(tradRow).toBeDefined();
    expect(tradRow?.notes).toContain("multi-byte");
  });
});
