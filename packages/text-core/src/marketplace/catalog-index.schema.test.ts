/**
 * Round-trip test for catalog-index.schema.json (T-02c acceptance criterion).
 *
 * The full runtime validator construction (with integrity hashing and typed
 * error wrapping) lands in T-03 / `marketplace/validators.ts`. This test
 * proves the schema itself is well-formed and accepts the real upstream
 * index.json shape — catching authoring bugs in the schema before T-03
 * builds on top of it.
 */

import { describe, it, expect } from "vitest";
import { z } from "zod";
import catalogIndexSchema from "../../schemas/catalog-index.schema.json" with { type: "json" };

describe("catalog-index.schema.json", () => {
  it("is a valid JSON Schema (z.fromJSONSchema constructs without throwing)", () => {
    expect(() => z.fromJSONSchema(catalogIndexSchema)).not.toThrow();
  });

  it("accepts the real upstream index.json (empty seed catalog)", () => {
    const liveSeedIndex = {
      schemaVersion: 1,
      generatedAt: "1970-01-01T00:00:00Z",
      catalogName: "papia-presets",
      catalogVersion: "0.1.0",
      domains: [],
      presets: [],
    };
    const validator = z.fromJSONSchema(catalogIndexSchema);
    const result = validator.safeParse(liveSeedIndex);
    expect(result.success).toBe(true);
  });

  it("accepts a populated index with one realistic IndexEntry", () => {
    const richIndex = {
      schemaVersion: 1,
      generatedAt: "2026-05-19T12:00:00Z",
      catalogName: "papia-presets",
      catalogVersion: "0.2.0",
      domains: ["health", "general"],
      presets: [
        {
          id: "health-basics",
          name: "Health Basics",
          nameKriolu: "Saudi Baziku",
          description:
            "Common health vocabulary for clinic-facing translation.",
          domain: "health",
          latestVersion: "1.0.0",
          entryCount: 42,
          dialects: ["santiago", "sao-vicente"],
          sourceLanguage: "en",
          targetLanguage: "kea",
          authors: [{ name: "Test Author", github: "@test" }],
          alupecValidated: true,
          featured: true,
          minSkrebeVersion: "0.5.0",
          tags: ["clinical", "patient-facing"],
          manifestUrl:
            "https://raw.githubusercontent.com/deznode/papia-presets/main/presets/health-basics/manifest.json",
          glossaryUrl:
            "https://raw.githubusercontent.com/deznode/papia-presets/main/presets/health-basics/glossary.json",
          updatedAt: "2026-05-15",
        },
      ],
    };
    const validator = z.fromJSONSchema(catalogIndexSchema);
    const result = validator.safeParse(richIndex);
    expect(result.success).toBe(true);
  });

  it('rejects wrong schemaVersion (catches "update Skrebe" path)', () => {
    const wrongVersion = {
      schemaVersion: 2,
      generatedAt: "2026-05-19T12:00:00Z",
      catalogName: "papia-presets",
      catalogVersion: "0.1.0",
      domains: [],
      presets: [],
    };
    const validator = z.fromJSONSchema(catalogIndexSchema);
    expect(validator.safeParse(wrongVersion).success).toBe(false);
  });

  it("rejects an entry missing the new latestVersion field", () => {
    const missingLatestVersion = {
      schemaVersion: 1,
      generatedAt: "2026-05-19T12:00:00Z",
      catalogName: "papia-presets",
      catalogVersion: "0.1.0",
      domains: ["general"],
      presets: [
        {
          id: "x",
          name: "X",
          description: "X description goes here long enough.",
          domain: "general",
          // latestVersion omitted on purpose
          entryCount: 1,
          dialects: ["santiago"],
          sourceLanguage: "en",
          targetLanguage: "kea",
          authors: [{ name: "A" }],
          alupecValidated: false,
          featured: false,
          tags: [],
          manifestUrl: "https://example.invalid/x/manifest.json",
          glossaryUrl: "https://example.invalid/x/glossary.json",
          updatedAt: "2026-05-15",
        },
      ],
    };
    const validator = z.fromJSONSchema(catalogIndexSchema);
    expect(validator.safeParse(missingLatestVersion).success).toBe(false);
  });

  it("rejects an unknown dialect on an entry", () => {
    const unknownDialect = {
      schemaVersion: 1,
      generatedAt: "2026-05-19T12:00:00Z",
      catalogName: "papia-presets",
      catalogVersion: "0.1.0",
      domains: ["general"],
      presets: [
        {
          id: "x",
          name: "X",
          description: "X description goes here long enough.",
          domain: "general",
          latestVersion: "1.0.0",
          entryCount: 1,
          dialects: ["atlantis"],
          sourceLanguage: "en",
          targetLanguage: "kea",
          authors: [{ name: "A" }],
          alupecValidated: false,
          featured: false,
          tags: [],
          manifestUrl: "https://example.invalid/x/manifest.json",
          glossaryUrl: "https://example.invalid/x/glossary.json",
          updatedAt: "2026-05-15",
        },
      ],
    };
    const validator = z.fromJSONSchema(catalogIndexSchema);
    expect(validator.safeParse(unknownDialect).success).toBe(false);
  });
});
