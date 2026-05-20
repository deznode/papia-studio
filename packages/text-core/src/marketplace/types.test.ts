/**
 * Type-level fixture tests for the marketplace types.
 *
 * The primary value is at `tsc` time: if any of these literal fixtures
 * stops typechecking, the upstream `papia-presets` schema has drifted
 * from our hand-written types. The runtime assertions are belt-and-
 * suspenders so a developer running `vitest` notices when the structure
 * shifts (e.g. a renamed field that the compiler can't catch because
 * the field is optional).
 */

import { describe, it, expect } from "vitest";
import type {
  CatalogIndex,
  IndexEntry,
  PresetManifest,
  PresetGlossaryFile,
  InstalledPreset,
} from "./types.js";

/**
 * Real `index.json` content from
 * https://raw.githubusercontent.com/deznode/papia-presets/main/index.json
 * (the seed index — no presets published yet).
 *
 * If this stops compiling, the catalog schema has changed in a way that
 * affects the type contract.
 */
const liveIndex: CatalogIndex = {
  schemaVersion: 1,
  generatedAt: "1970-01-01T00:00:00Z",
  catalogName: "papia-presets",
  catalogVersion: "0.1.0",
  domains: [],
  presets: [],
};

/**
 * Synthetic but schema-conformant IndexEntry — covers every required
 * field, plus the optional ones documented in
 * `papia-presets/scripts/build-index.ts`.
 */
const syntheticEntry: IndexEntry = {
  id: "health-basic",
  name: "Health Basics",
  nameKriolu: "Saudi Baziku",
  description: "Common health vocabulary for clinic-facing translation.",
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
  manifestUrl: "https://example.invalid/health-basic/manifest.json",
  glossaryUrl: "https://example.invalid/health-basic/glossary.json",
  updatedAt: "2026-05-15",
};

/**
 * The `_example` preset's manifest verbatim, used as a real-shape fixture
 * across this file and `preset-glossary.test.ts`.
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

const exampleGlossaryFile: PresetGlossaryFile = {
  schemaVersion: 1,
  entries: [
    {
      source: "example term",
      targets: [{ term: "termu di izenplu", preferred: true }],
      policy: "should",
      notes: "Placeholder.",
      partOfSpeech: "noun",
    },
  ],
};

describe("marketplace types — live-shape fixtures", () => {
  it("CatalogIndex accepts the real upstream index.json shape", () => {
    expect(liveIndex.schemaVersion).toBe(1);
    expect(liveIndex.catalogName).toBe("papia-presets");
    expect(Array.isArray(liveIndex.presets)).toBe(true);
  });

  it("IndexEntry covers every field the build-index script emits", () => {
    expect(syntheticEntry.latestVersion).toBe("1.0.0");
    expect(syntheticEntry.featured).toBe(true);
    expect(syntheticEntry.manifestUrl).toMatch(/manifest\.json$/);
    expect(syntheticEntry.glossaryUrl).toMatch(/glossary\.json$/);
  });

  it("PresetManifest accepts the real _example manifest verbatim", () => {
    expect(exampleManifest.id).toBe("_example");
    expect(exampleManifest.license).toBe("CC-BY-SA-4.0");
    expect(exampleManifest.dialects).toEqual(["santiago"]);
  });

  it("PresetGlossaryFile accepts the real _example glossary shape", () => {
    expect(exampleGlossaryFile.schemaVersion).toBe(1);
    expect(exampleGlossaryFile.entries[0]?.targets[0]?.preferred).toBe(true);
  });

  it("InstalledPreset composes manifest + adopted entries", () => {
    const installed: InstalledPreset = {
      id: exampleManifest.id,
      manifest: exampleManifest,
      entries: [],
      installedAt: Date.now(),
      installedVersion: exampleManifest.version,
    };
    expect(installed.id).toBe("_example");
    expect(installed.installedVersion).toBe("0.0.1");
  });
});
