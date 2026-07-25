import { describe, it, expect } from "vitest";
import { validateBundle } from "./validate.js";

/** Minimal valid bilingual v0.3 bundle for testing */
function validBundle(overrides?: Record<string, unknown>) {
  return {
    version: "0.4",
    meta: {
      id: "test-id",
      title: "Test",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
      sourceLanguage: "en",
      targetLanguage: "kea",
    },
    source: { text: "Hello" },
    target: { text: "Ola" },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...overrides,
  };
}

/** Target-only v0.3 bundle (greenfield Kriolu) */
function targetOnlyBundle(overrides?: Record<string, unknown>) {
  return {
    version: "0.4",
    meta: {
      id: "target-only-id",
      title: "Greenfield Kriolu",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
      targetLanguage: "kea",
    },
    target: { text: "Ola mundu" },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...overrides,
  };
}

/** Source-only v0.3 bundle (greenfield English) */
function sourceOnlyBundle(overrides?: Record<string, unknown>) {
  return {
    version: "0.4",
    meta: {
      id: "source-only-id",
      title: "Greenfield English",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
      sourceLanguage: "en",
    },
    source: { text: "Hello world" },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...overrides,
  };
}

describe("validateBundle", () => {
  it("accepts a valid bilingual v0.3 bundle", () => {
    const bundle = validBundle();
    expect(validateBundle(bundle)).toBe(bundle);
  });

  it("rejects null", () => {
    expect(() => validateBundle(null)).toThrow("expected object");
  });

  it("rejects non-object", () => {
    expect(() => validateBundle("string")).toThrow("expected object");
  });

  it("rejects unknown version", () => {
    expect(() => validateBundle(validBundle({ version: "0.1" }))).toThrow(
      "Unsupported bundle version"
    );
  });

  it("rejects missing meta", () => {
    expect(() => validateBundle(validBundle({ meta: undefined }))).toThrow(
      "missing required field (meta)"
    );
  });

  it("rejects bundle with neither source nor target", () => {
    expect(() =>
      validateBundle(validBundle({ source: undefined, target: undefined }))
    ).toThrow("must have at least one of source or target");
  });

  it("accepts bundle with only target (greenfield Kriolu)", () => {
    const bundle = targetOnlyBundle();
    const result = validateBundle(bundle);
    expect(result).toBe(bundle);
    expect(result.version).toBe("0.4");
  });

  it("accepts bundle with only source (greenfield English)", () => {
    const bundle = sourceOnlyBundle();
    const result = validateBundle(bundle);
    expect(result).toBe(bundle);
    expect(result.version).toBe("0.4");
  });

  it("accepts bundle without meta.sourceLanguage and without meta.targetLanguage", () => {
    const bundle = validBundle({
      meta: {
        id: "test-id",
        title: "Test",
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    });
    expect(validateBundle(bundle)).toBe(bundle);
  });

  it("rejects missing meta.id", () => {
    expect(() =>
      validateBundle(
        validBundle({ meta: { sourceLanguage: "en", targetLanguage: "kea" } })
      )
    ).toThrow("meta.id must be a non-empty string");
  });

  it("rejects empty meta.id", () => {
    const bundle = validBundle();
    (bundle.meta as Record<string, unknown>).id = "";
    expect(() => validateBundle(bundle)).toThrow(
      "meta.id must be a non-empty string"
    );
  });

  it("rejects numeric meta.id", () => {
    const bundle = validBundle();
    (bundle.meta as Record<string, unknown>).id = 123;
    expect(() => validateBundle(bundle)).toThrow(
      "meta.id must be a non-empty string"
    );
  });

  it("rejects non-string meta.sourceLanguage when present", () => {
    const bundle = validBundle();
    (bundle.meta as Record<string, unknown>).sourceLanguage = 42;
    expect(() => validateBundle(bundle)).toThrow(
      "meta.sourceLanguage must be a string"
    );
  });

  it("rejects non-string meta.targetLanguage when present", () => {
    const bundle = validBundle();
    (bundle.meta as Record<string, unknown>).targetLanguage = null;
    expect(() => validateBundle(bundle)).toThrow(
      "meta.targetLanguage must be a string"
    );
  });

  it("rejects non-string source.text", () => {
    expect(() => validateBundle(validBundle({ source: { text: 42 } }))).toThrow(
      "source.text must be a string"
    );
  });

  it("rejects missing source.text", () => {
    expect(() => validateBundle(validBundle({ source: {} }))).toThrow(
      "source.text must be a string"
    );
  });

  it("rejects non-string target.text", () => {
    expect(() =>
      validateBundle(validBundle({ target: { text: null } }))
    ).toThrow("target.text must be a string");
  });

  it("does not validate source.text when source is absent", () => {
    // Sanity: a target-only bundle must not trip source.text validation.
    expect(() => validateBundle(targetOnlyBundle())).not.toThrow();
  });

  it("does not validate target.text when target is absent", () => {
    expect(() => validateBundle(sourceOnlyBundle())).not.toThrow();
  });

  it("accepts empty string source.text", () => {
    const bundle = validBundle({ source: { text: "" } });
    expect(validateBundle(bundle)).toBe(bundle);
  });

  it("accepts bundle with optional meta fields (dialect_preference)", () => {
    const bundle = validBundle({
      meta: {
        id: "test-id",
        title: "Test",
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
        sourceLanguage: "en",
        targetLanguage: "kea",
        dialect_preference: "sotavento",
      },
    });
    expect(validateBundle(bundle)).toBe(bundle);
  });

  it("migrates a v0.2 bundle through to current v0.4", () => {
    const v02 = validBundle({ version: "0.2" });
    const result = validateBundle(v02);
    expect(result.version).toBe("0.4");
    expect(result.meta).toEqual(v02.meta);
    expect(result.source).toEqual(v02.source);
    expect(result.target).toEqual(v02.target);
  });

  it("migrates a v0.2 bundle and rejects if structurally invalid post-migration", () => {
    // v0.2 with bogus source.text — after migration, validation should still trip the type check.
    const v02 = validBundle({ version: "0.2", source: { text: 99 } });
    expect(() => validateBundle(v02)).toThrow("source.text must be a string");
  });

  it("reads a v0.3 bundle via migration and accepts it as v0.4", () => {
    const v03 = validBundle({ version: "0.3" });
    const result = validateBundle(v03);
    expect(result.version).toBe("0.4");
    expect(result.meta).toEqual(v03.meta);
  });

  it("accepts a v0.4 bundle carrying an optional review record", () => {
    const bundle = validBundle({
      review: {
        units: { "abc12345:0": { status: "reviewed" } },
        pendingProposals: [],
      },
    });
    expect(validateBundle(bundle)).toBe(bundle);
  });

  it("rejects a review record missing pendingProposals", () => {
    const bundle = validBundle({ review: { units: {} } });
    expect(() => validateBundle(bundle)).toThrow(
      "review must have a units object and a pendingProposals array"
    );
  });
});
