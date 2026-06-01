import { describe, it, expect } from "vitest";
import { PAPIA_DICTIONARY_VERSION, type GlossaryEntry } from "@papia/text-core";
import type { CollectionEntry } from "@/lib/storage/db";
import {
  PRESET_BUNDLE_KIND,
  PRESET_BUNDLE_VERSION,
  formatBundleError,
  formatPresetBundle,
  isValidGlossaryEntryRow,
  parsePresetBundle,
} from "../preset-bundle-io";

function makeCollectionEntries(): CollectionEntry[] {
  return [
    {
      id: "ent-1",
      collectionId: "col-a",
      word: "minino",
      english: "child",
      pos: "noun",
      dialect: "badiu",
      example: "kel minino li",
      notes: "informal",
      createdAt: 1700000000000,
    },
    {
      id: "ent-2",
      collectionId: "col-a",
      word: "djuda",
      english: "to help",
      pos: "verb",
      createdAt: 1700000000001,
    },
  ];
}

function makeGlossaryEntries(): GlossaryEntry[] {
  return [
    {
      id: "g-1",
      source: "child",
      targets: ["minino"],
      policy: "must",
      notes: "core vocabulary",
    },
    {
      id: "g-2",
      source: "to help",
      targets: ["djuda", "ajuda"],
      policy: "should",
    },
    {
      id: "g-3",
      source: "house",
      targets: ["kaza"],
      policy: "avoid",
    },
  ];
}

describe("formatPresetBundle", () => {
  it("emits the canonical envelope shape", () => {
    const json = formatPresetBundle(
      { name: "My Collection", entries: makeCollectionEntries() },
      makeGlossaryEntries(),
      { exportedAt: "2026-05-31T00:00:00.000Z" }
    );
    const parsed = JSON.parse(json);
    expect(parsed.version).toBe(PRESET_BUNDLE_VERSION);
    expect(parsed.kind).toBe(PRESET_BUNDLE_KIND);
    expect(parsed.exportedAt).toBe("2026-05-31T00:00:00.000Z");
    expect(parsed.collection.version).toBe(PAPIA_DICTIONARY_VERSION);
    expect(parsed.collection.name).toBe("My Collection");
    expect(parsed.collection.words).toHaveLength(2);
    expect(parsed.glossary).toHaveLength(3);
  });

  it("drops optional collection-word fields when undefined (no nulls)", () => {
    const minimal: CollectionEntry[] = [
      {
        id: "ent-3",
        collectionId: "col-a",
        word: "katxor",
        english: "dog",
        createdAt: 1700000000002,
      },
    ];
    const json = formatPresetBundle({ name: "C", entries: minimal }, []);
    const parsed = JSON.parse(json) as {
      collection: { words: Record<string, unknown>[] };
    };
    const word = parsed.collection.words[0]!;
    expect(word.word).toBe("katxor");
    expect(word.english).toBe("dog");
    expect("pos" in word).toBe(false);
    expect("dialect" in word).toBe(false);
    expect("example" in word).toBe(false);
    expect("notes" in word).toBe(false);
  });

  it("defaults exportedAt to a current ISO string when omitted", () => {
    const json = formatPresetBundle({ name: "C", entries: [] }, []);
    const parsed = JSON.parse(json) as { exportedAt: string };
    expect(parsed.exportedAt).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
    );
  });
});

describe("parsePresetBundle — happy path", () => {
  it("round-trips through format → parse", () => {
    const json = formatPresetBundle(
      { name: "C", entries: makeCollectionEntries() },
      makeGlossaryEntries(),
      { exportedAt: "2026-05-31T00:00:00.000Z" }
    );
    const result = parsePresetBundle(json);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.kind).toBe(PRESET_BUNDLE_KIND);
    expect(result.value.version).toBe(PRESET_BUNDLE_VERSION);
    expect(result.value.collection.words).toHaveLength(2);
    expect(result.value.glossary).toHaveLength(3);
    expect(result.value.collection.words[0]!.word).toBe("minino");
  });
});

describe("parsePresetBundle — error paths", () => {
  it("rejects invalid JSON with parse-error", () => {
    const result = parsePresetBundle("not json at all }");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe("parse-error");
  });

  it("rejects non-object JSON with not-an-object", () => {
    expect(parsePresetBundle("5").ok).toBe(false);
    expect(parsePresetBundle("null").ok).toBe(false);
    expect(parsePresetBundle("[]").ok).toBe(false);
    const result = parsePresetBundle("[]");
    if (result.ok) return;
    expect(result.error.kind).toBe("not-an-object");
  });

  it("rejects missing/wrong kind with wrong-kind", () => {
    const result = parsePresetBundle(
      JSON.stringify({
        version: 1,
        kind: "papia-something-else",
        collection: { version: PAPIA_DICTIONARY_VERSION, words: [] },
        glossary: [],
      })
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe("wrong-kind");
    if (result.error.kind === "wrong-kind") {
      expect(result.error.actual).toBe("papia-something-else");
    }
  });

  it("rejects wrong version with wrong-version", () => {
    const result = parsePresetBundle(
      JSON.stringify({
        version: 2,
        kind: PRESET_BUNDLE_KIND,
        collection: { version: PAPIA_DICTIONARY_VERSION, words: [] },
        glossary: [],
      })
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe("wrong-version");
  });

  it("rejects missing collection with missing-collection", () => {
    const result = parsePresetBundle(
      JSON.stringify({
        version: 1,
        kind: PRESET_BUNDLE_KIND,
        glossary: [],
      })
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe("missing-collection");
  });

  it("rejects malformed collection (no words array) with missing-collection", () => {
    const result = parsePresetBundle(
      JSON.stringify({
        version: 1,
        kind: PRESET_BUNDLE_KIND,
        collection: { version: PAPIA_DICTIONARY_VERSION }, // no words[]
        glossary: [],
      })
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe("missing-collection");
  });

  it("rejects missing glossary with missing-glossary", () => {
    const result = parsePresetBundle(
      JSON.stringify({
        version: 1,
        kind: PRESET_BUNDLE_KIND,
        collection: { version: PAPIA_DICTIONARY_VERSION, words: [] },
      })
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe("missing-glossary");
  });
});

describe("formatBundleError", () => {
  it("renders a message for every variant", () => {
    expect(formatBundleError({ kind: "parse-error", message: "x" })).toContain(
      "Could not read"
    );
    expect(formatBundleError({ kind: "not-an-object" })).toContain(
      "not a JSON object"
    );
    expect(formatBundleError({ kind: "wrong-kind", actual: "foo" })).toContain(
      "foo"
    );
    expect(formatBundleError({ kind: "wrong-version", actual: 99 })).toContain(
      "99"
    );
    expect(formatBundleError({ kind: "missing-collection" })).toContain(
      "collection"
    );
    expect(formatBundleError({ kind: "missing-glossary" })).toContain(
      "glossary"
    );
  });
});

describe("isValidGlossaryEntryRow", () => {
  it("accepts a well-formed entry", () => {
    expect(
      isValidGlossaryEntryRow({
        id: "x",
        source: "child",
        targets: ["minino"],
        policy: "must",
      })
    ).toBe(true);
  });

  it("rejects empty targets", () => {
    expect(
      isValidGlossaryEntryRow({
        id: "x",
        source: "child",
        targets: [],
        policy: "must",
      })
    ).toBe(false);
  });

  it("rejects unknown policy", () => {
    expect(
      isValidGlossaryEntryRow({
        id: "x",
        source: "child",
        targets: ["minino"],
        policy: "maybe",
      })
    ).toBe(false);
  });

  it("rejects non-object input", () => {
    expect(isValidGlossaryEntryRow(null)).toBe(false);
    expect(isValidGlossaryEntryRow("hi")).toBe(false);
  });
});
