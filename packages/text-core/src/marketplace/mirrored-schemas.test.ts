/**
 * Sanity-check that the mirrored upstream schemas (preset-manifest.schema.json
 * and glossary-entry.schema.json) load as JSON modules and can be turned into
 * Zod validators via z.fromJSONSchema. T-03 will wrap these with integrity
 * assertions and the full error-handling family; this test exists so a broken
 * schema mirror surfaces immediately in Wave 1 rather than mid-T-03.
 */

import { describe, it, expect } from "vitest";
import { z } from "zod";
import presetManifestSchema from "../../schemas/preset-manifest.schema.json" with { type: "json" };
import glossaryEntrySchema from "../../schemas/glossary-entry.schema.json" with { type: "json" };

describe("mirrored schemas — z.fromJSONSchema integration", () => {
  it("preset-manifest.schema.json loads and accepts a schema-conformant manifest", () => {
    // NB: the upstream `presets/_example/manifest.json` uses `id: "_example"`,
    // which intentionally violates the schema's id pattern so the build-index
    // script can skip leading-underscore directories. Use a realistic
    // schema-conformant fixture here.
    const validator = z.fromJSONSchema(presetManifestSchema);
    const manifest = {
      schemaVersion: 1,
      id: "health-basics",
      name: "Health Basics",
      nameKriolu: "Saudi Baziku",
      description: "Common health vocabulary for clinic-facing translation.",
      domain: "health",
      version: "1.0.0",
      license: "CC-BY-SA-4.0",
      entryCount: 42,
      dialects: ["santiago"],
      sourceLanguage: "en",
      targetLanguage: "kea",
      authors: [{ name: "Test Author", github: "@deznode" }],
      maintainers: ["@deznode"],
      sources: ["Authoritative source citation goes here, at least 5 chars."],
      createdAt: "2026-05-15",
      updatedAt: "2026-05-15",
      tags: ["clinical", "patient-facing"],
    };
    expect(validator.safeParse(manifest).success).toBe(true);
  });

  it("preset-manifest.schema.json rejects a missing required field", () => {
    const validator = z.fromJSONSchema(presetManifestSchema);
    const bad = {
      schemaVersion: 1,
      // id missing
      name: "X",
      description: "X description goes here long enough.",
      domain: "general",
      version: "0.0.1",
      license: "CC-BY-SA-4.0",
      entryCount: 1,
      sourceLanguage: "en",
      targetLanguage: "kea",
      authors: [{ name: "A" }],
      sources: ["source-attribution-string-long-enough"],
      createdAt: "2026-05-15",
      updatedAt: "2026-05-15",
    };
    expect(validator.safeParse(bad).success).toBe(false);
  });

  it("glossary-entry.schema.json loads and accepts the real _example glossary", () => {
    const validator = z.fromJSONSchema(glossaryEntrySchema);
    const exampleGlossary = {
      schemaVersion: 1,
      entries: [
        {
          source: "example term",
          targets: [{ term: "termu di izenplu", preferred: true }],
          policy: "should",
          notes: "Placeholder.",
          partOfSpeech: "noun",
        },
        {
          source: "mandatory term",
          targets: [
            { term: "termu obrigatóriu", preferred: true, dialect: "santiago" },
          ],
          policy: "must",
          partOfSpeech: "noun",
        },
      ],
    };
    expect(validator.safeParse(exampleGlossary).success).toBe(true);
  });

  it("glossary-entry.schema.json rejects an entry with an empty targets array", () => {
    const validator = z.fromJSONSchema(glossaryEntrySchema);
    const bad = {
      schemaVersion: 1,
      entries: [{ source: "x", targets: [], policy: "should" }],
    };
    expect(validator.safeParse(bad).success).toBe(false);
  });

  it("glossary-entry.schema.json rejects an unknown policy value", () => {
    const validator = z.fromJSONSchema(glossaryEntrySchema);
    const bad = {
      schemaVersion: 1,
      entries: [
        {
          source: "x",
          targets: [{ term: "y" }],
          policy: "maybe", // not in the enum
        },
      ],
    };
    expect(validator.safeParse(bad).success).toBe(false);
  });
});
