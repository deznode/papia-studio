import { describe, it, expect } from "vitest";
import { adoptPresetEntry } from "./preset-glossary.js";
import type { GlossaryFileEntry, PresetManifest } from "./types.js";

/**
 * Fixture taken verbatim from
 * https://raw.githubusercontent.com/deznode/papia-presets/main/presets/_example/manifest.json
 * as of 2026-05-19 — keeps the test grounded in the real upstream shape.
 */
const exampleManifest: PresetManifest = {
  schemaVersion: 1,
  id: "_example",
  name: "Example Preset (Scaffold Reference)",
  nameKriolu: "Izenplu",
  description:
    "Scaffold reference showing the file layout and manifest fields. Not loaded into the catalog. Delete and replace with your own preset.",
  domain: "general",
  version: "0.0.1",
  license: "CC-BY-SA-4.0",
  entryCount: 3,
  dialects: ["santiago"],
  sourceLanguage: "en",
  targetLanguage: "kea",
  authors: [{ name: "Papia Studio", github: "@deznode" }],
  maintainers: ["@deznode"],
  sources: [
    "Scaffold example — entries are placeholders and should be replaced with content from authoritative sources before publication.",
  ],
  createdAt: "2026-05-15",
  updatedAt: "2026-05-15",
  tags: ["example", "scaffold"],
};

describe("adoptPresetEntry", () => {
  it("adopts a simple single-target entry with explicit preferred=true", () => {
    const entry: GlossaryFileEntry = {
      source: "example term",
      targets: [{ term: "termu di izenplu", preferred: true }],
      policy: "should",
      notes: "Placeholder.",
      partOfSpeech: "noun",
    };
    const adopted = adoptPresetEntry(entry, exampleManifest);
    expect(adopted).toMatchObject({
      id: "_example:example term",
      source: "example term",
      targets: ["termu di izenplu"],
      targetMeta: [{ term: "termu di izenplu", preferred: true }],
      policy: "should",
      notes: "Placeholder.",
    });
    expect(adopted.targetMeta).toHaveLength(1);
    expect(adopted.targetMeta?.[0]?.preferred).toBe(true);
  });

  it("preserves dialect and register on targetMeta", () => {
    const entry: GlossaryFileEntry = {
      source: "mandatory term",
      targets: [
        {
          term: "termu obrigatoriu",
          preferred: true,
          dialect: "santiago",
          register: "formal",
        },
      ],
      policy: "must",
    };
    const adopted = adoptPresetEntry(entry, exampleManifest);
    expect(adopted.targetMeta?.[0]).toEqual({
      term: "termu obrigatoriu",
      preferred: true,
      dialect: "santiago",
      register: "formal",
    });
  });

  it("uses entry.id when provided instead of deriving from preset.id + source", () => {
    const entry: GlossaryFileEntry = {
      id: "custom-stable-id",
      source: "x",
      targets: [{ term: "y" }],
      policy: "should",
    };
    expect(adoptPresetEntry(entry, exampleManifest).id).toBe(
      "custom-stable-id"
    );
  });

  it("derives id from preset.id + source when entry.id is absent", () => {
    const entry: GlossaryFileEntry = {
      source: "forbidden term",
      targets: [{ term: "termu pruibidu" }],
      policy: "avoid",
    };
    expect(adoptPresetEntry(entry, exampleManifest).id).toBe(
      "_example:forbidden term"
    );
  });

  it("flat targets[] is preferred-first when an explicit preferred target appears later", () => {
    const entry: GlossaryFileEntry = {
      source: "multi",
      targets: [
        { term: "alt-1" },
        { term: "alt-2" },
        { term: "preferred-one", preferred: true },
      ],
      policy: "should",
    };
    const adopted = adoptPresetEntry(entry, exampleManifest);
    expect(adopted.targets).toEqual(["preferred-one", "alt-1", "alt-2"]);
    expect(adopted.targetMeta?.[0]?.term).toBe("preferred-one");
    expect(adopted.targetMeta?.[0]?.preferred).toBe(true);
  });

  it("preserves input order when no target has preferred=true (schema convention: first is preferred)", () => {
    const entry: GlossaryFileEntry = {
      source: "no-explicit-preferred",
      targets: [{ term: "first-implicit" }, { term: "second" }],
      policy: "should",
    };
    const adopted = adoptPresetEntry(entry, exampleManifest);
    expect(adopted.targets).toEqual(["first-implicit", "second"]);
    // No `preferred` field on targetMeta when source didn't set one
    expect(adopted.targetMeta?.[0]?.preferred).toBeUndefined();
  });

  it("omits optional fields (notes/context) from the output when absent in source", () => {
    const entry: GlossaryFileEntry = {
      source: "plain",
      targets: [{ term: "t" }],
      policy: "should",
    };
    const adopted = adoptPresetEntry(entry, exampleManifest);
    expect(adopted.notes).toBeUndefined();
    expect(adopted.context).toBeUndefined();
    // targetMeta is still populated (it's index-aligned), but its single
    // record has no optional fields beyond `term`.
    expect(adopted.targetMeta?.[0]).toEqual({ term: "t" });
  });
});
