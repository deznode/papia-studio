import { describe, it, expect, beforeEach } from "vitest";
import { __resetValidatorsForTest, getValidators } from "./validators.js";
import { CatalogIntegrityError } from "./types.js";

describe("marketplace validators — module load", () => {
  beforeEach(() => {
    __resetValidatorsForTest();
  });

  it("passes the integrity check and constructs all three validators", async () => {
    const validators = await getValidators();
    expect(validators.catalogIndexValidator).toBeDefined();
    expect(validators.glossaryFileValidator).toBeDefined();
    expect(validators.presetManifestValidator).toBeDefined();
  });

  it("memoizes — second call returns the same promise (no double-init)", async () => {
    const p1 = getValidators();
    const p2 = getValidators();
    expect(p1).toBe(p2);
    await Promise.all([p1, p2]); // settle so afterEach is clean
  });

  it("catalogIndexValidator accepts the real upstream index.json", async () => {
    const { catalogIndexValidator } = await getValidators();
    const live = {
      schemaVersion: 1,
      generatedAt: "1970-01-01T00:00:00Z",
      catalogName: "papia-presets",
      catalogVersion: "0.1.0",
      domains: [],
      presets: [],
    };
    expect(catalogIndexValidator.safeParse(live).success).toBe(true);
  });

  it("presetManifestValidator accepts a schema-conformant manifest", async () => {
    const { presetManifestValidator } = await getValidators();
    expect(
      presetManifestValidator.safeParse({
        schemaVersion: 1,
        id: "health-basics",
        name: "Health Basics",
        description: "Common health vocabulary for clinic translation.",
        domain: "health",
        version: "1.0.0",
        license: "CC-BY-SA-4.0",
        entryCount: 5,
        sourceLanguage: "en",
        targetLanguage: "kea",
        authors: [{ name: "A" }],
        sources: ["Authoritative reference citation goes here."],
        createdAt: "2026-05-15",
        updatedAt: "2026-05-15",
      }).success
    ).toBe(true);
  });

  it("glossaryFileValidator accepts a basic two-entry file", async () => {
    const { glossaryFileValidator } = await getValidators();
    expect(
      glossaryFileValidator.safeParse({
        schemaVersion: 1,
        entries: [
          { source: "a", targets: [{ term: "b" }], policy: "should" },
          {
            source: "c",
            targets: [{ term: "d", preferred: true, dialect: "santiago" }],
            policy: "must",
          },
        ],
      }).success
    ).toBe(true);
  });
});

describe("marketplace validators — integrity guard", () => {
  beforeEach(() => {
    __resetValidatorsForTest();
  });

  it("exposes CatalogIntegrityError as a discriminable class", async () => {
    // The integrity check is exercised by the production load path.
    // We can't easily corrupt a JSON module from a test (it's bundled),
    // so this test asserts the error class is reachable for callers
    // that handle it. The real exercise lives in a future security
    // test that swaps the integrity.json contents at module-load time.
    const err = new CatalogIntegrityError("test", "file.json", "aaa", "bbb");
    expect(err).toBeInstanceOf(CatalogIntegrityError);
    expect(err.schemaFile).toBe("file.json");
    expect(err.expectedSha256).toBe("aaa");
    expect(err.observedSha256).toBe("bbb");
  });
});
