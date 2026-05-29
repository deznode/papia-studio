import { describe, it, expect } from "vitest";
import {
  formatCollectionCSV,
  formatCollectionJSON,
  parseCollectionCSV,
  parseCollectionJSON,
} from "../dictionary-io";
import type { CollectionEntry } from "@/lib/storage/db";
import { parsePapiaDictionary } from "@papia/text-core";

const fixture: CollectionEntry[] = [
  {
    id: "row-1",
    collectionId: "c1",
    word: "kumida",
    english: "food",
    pos: "noun",
    dialect: "common",
    example: "N gosta di kumida.",
    createdAt: 1,
  },
  {
    id: "row-2",
    collectionId: "c1",
    word: "papia",
    english: 'to speak; literally "to chat"',
    pos: "verb",
    dialect: "badiu",
    notes: "high frequency",
    createdAt: 2,
  },
  {
    id: "row-3",
    collectionId: "c1",
    word: "krioulu",
    english: "Cape Verdean Creole, our language",
    createdAt: 3,
  },
];

describe("formatCollectionCSV", () => {
  it("emits a header + one row per entry", () => {
    const csv = formatCollectionCSV(fixture);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("word,english,pos,dialect,example,notes");
    expect(lines).toHaveLength(4);
  });

  it("RFC-4180 quotes fields containing commas or quotes", () => {
    const csv = formatCollectionCSV(fixture);
    // Row 2 has both a comma AND quotes in the english gloss.
    expect(csv).toContain('"to speak; literally ""to chat"""');
    // Row 3 has a comma.
    expect(csv).toContain('"Cape Verdean Creole, our language"');
  });

  it("emits empty (unquoted) cells for missing optional fields", () => {
    const csv = formatCollectionCSV([
      {
        id: "x",
        collectionId: "c1",
        word: "a",
        english: "b",
        createdAt: 1,
      },
    ]);
    expect(csv.split("\n")[1]).toBe("a,b,,,,");
  });
});

describe("parseCollectionCSV", () => {
  it("round-trips formatCollectionCSV output", () => {
    const csv = formatCollectionCSV(fixture);
    const { valid, skipped } = parseCollectionCSV(csv);
    expect(skipped).toEqual([]);
    expect(valid).toHaveLength(3);
    expect(valid[0]).toMatchObject({
      word: "kumida",
      english: "food",
      pos: "noun",
      dialect: "common",
      example: "N gosta di kumida.",
    });
    expect(valid[1]).toMatchObject({
      word: "papia",
      english: 'to speak; literally "to chat"',
      notes: "high frequency",
    });
  });

  it("tolerates column reordering", () => {
    const reordered = "english,word\n" + "food,kumida\nspeak,papia";
    const { valid, skipped } = parseCollectionCSV(reordered);
    expect(skipped).toEqual([]);
    expect(valid).toHaveLength(2);
    expect(valid[0]?.word).toBe("kumida");
  });

  it("skips rows missing required word or english", () => {
    const csv = "word,english\nkumida,food\n,empty\nempty,\n";
    const { valid, skipped } = parseCollectionCSV(csv);
    expect(valid).toHaveLength(1);
    expect(skipped).toHaveLength(2);
    expect(skipped[0]?.reason).toContain("missing word");
    expect(skipped[1]?.reason).toContain("missing english");
  });

  it("rejects invalid pos / dialect with row-level skip", () => {
    const csv = "word,english,pos,dialect\nkumida,food,bogus,common\n";
    const { valid, skipped } = parseCollectionCSV(csv);
    expect(valid).toEqual([]);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]?.reason).toContain('invalid pos "bogus"');
  });

  it("flags a missing header as a row-1 skip", () => {
    const { valid, skipped } = parseCollectionCSV("foo,bar\na,b\n");
    expect(valid).toEqual([]);
    expect(skipped[0]?.line).toBe(1);
    expect(skipped[0]?.reason).toContain("missing required columns");
  });

  it("handles empty and header-only input", () => {
    expect(parseCollectionCSV("")).toEqual({ valid: [], skipped: [] });
    expect(parseCollectionCSV("word,english\n")).toEqual({
      valid: [],
      skipped: [],
    });
  });

  it("normalizes word to lowercase", () => {
    const { valid } = parseCollectionCSV("word,english\nKUMIDA,food\n");
    expect(valid[0]?.word).toBe("kumida");
  });

  it("tolerates CRLF line endings", () => {
    const { valid, skipped } = parseCollectionCSV(
      "word,english\r\nkumida,food\r\npapia,speak\r\n"
    );
    expect(skipped).toEqual([]);
    expect(valid).toHaveLength(2);
  });

  it("preserves embedded newlines inside quoted fields (record tokenizer)", () => {
    // The exporter quotes any field containing \n or \r. A naive
    // split-on-newlines parser breaks the row into 2 broken half-records
    // and drops the second half of the multiline field; the record
    // tokenizer must hold open-quote state across line breaks.
    const csv =
      "word,english,example\n" +
      'kumida,food,"line1\nline2"\n' +
      "papia,speak,\n";
    const { valid, skipped } = parseCollectionCSV(csv);
    expect(skipped).toEqual([]);
    expect(valid).toHaveLength(2);
    expect(valid[0]?.example).toBe("line1\nline2");
    expect(valid[1]?.word).toBe("papia");
  });

  it("reports skip lines using the record's starting physical line", () => {
    // After a 3-line embedded-newline record, the next bad record's
    // physical start line is 5 (1 header + record spanning 2–4 + bad row).
    const csv =
      "word,english,example\n" +
      'kumida,food,"line1\nline2\nline3"\n' +
      ",no-word-here\n";
    const { valid, skipped } = parseCollectionCSV(csv);
    expect(valid).toHaveLength(1);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]?.line).toBe(5);
    expect(skipped[0]?.reason).toContain("missing word");
  });
});

describe("formatCollectionJSON", () => {
  it("emits the CLI-compatible shape with name + words", () => {
    const out = formatCollectionJSON({ name: "Fogo", entries: fixture });
    const parsed = JSON.parse(out);
    expect(parsed.version).toBe(1);
    expect(parsed.name).toBe("Fogo");
    expect(parsed.words).toHaveLength(3);
    expect(parsed.words[0]).toMatchObject({
      word: "kumida",
      english: "food",
      pos: "noun",
      dialect: "common",
      example: "N gosta di kumida.",
    });
  });

  it("omits optional fields rather than emitting null/undefined", () => {
    const out = formatCollectionJSON({
      name: "Tiny",
      entries: [
        { id: "x", collectionId: "c1", word: "a", english: "b", createdAt: 1 },
      ],
    });
    const w0 = JSON.parse(out).words[0];
    expect(w0).toEqual({ word: "a", english: "b" });
    expect("pos" in w0).toBe(false);
    expect("dialect" in w0).toBe(false);
  });

  it("output passes the CLI's parsePapiaDictionary", () => {
    const out = formatCollectionJSON({ name: "Brava", entries: fixture });
    const parsed = JSON.parse(out);
    const r = parsePapiaDictionary(parsed);
    expect(r.ok).toBe(true);
  });
});

describe("parseCollectionJSON", () => {
  it("round-trips a workbench export (content-equal modulo ids)", () => {
    const out = formatCollectionJSON({ name: "Fogo", entries: fixture });
    const { name, valid, skipped } = parseCollectionJSON(out);
    expect(name).toBe("Fogo");
    expect(skipped).toEqual([]);
    expect(valid).toHaveLength(3);
    expect(valid[0]).toMatchObject({
      word: "kumida",
      english: "food",
      pos: "noun",
      dialect: "common",
      example: "N gosta di kumida.",
    });
    expect(valid[1]).toMatchObject({
      word: "papia",
      english: 'to speak; literally "to chat"',
      pos: "verb",
      dialect: "badiu",
      notes: "high frequency",
    });
  });

  it("accepts bare-string CLI dictionary form but skips rows without english", () => {
    const cli = JSON.stringify({
      version: 1,
      words: ["code", "command"],
    });
    const { valid, skipped } = parseCollectionJSON(cli);
    expect(valid).toEqual([]);
    expect(skipped).toHaveLength(2);
    expect(skipped[0]?.reason).toContain("missing english");
  });

  it("skips per-row invalid pos / dialect without failing the whole parse", () => {
    const text = JSON.stringify({
      version: 1,
      name: "Mixed",
      words: [
        { word: "kumida", english: "food" },
        { word: "papia", english: "speak", pos: "bogus" },
      ],
    });
    const { valid, skipped } = parseCollectionJSON(text);
    expect(valid).toHaveLength(1);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]?.reason).toContain('invalid pos "bogus"');
  });

  it("throws on schema errors with a clean message", () => {
    expect(() => parseCollectionJSON('{"version":2,"words":[]}')).toThrow(
      /Schema error/
    );
    expect(() => parseCollectionJSON("not json at all")).toThrow(
      /Invalid JSON/
    );
  });
});
