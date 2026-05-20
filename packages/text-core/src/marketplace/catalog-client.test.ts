import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { fetchIndex } from "./catalog-client.js";
import {
  CatalogParseError,
  CatalogPayloadError,
  CatalogSchemaVersionError,
  CatalogUnavailableError,
} from "./types.js";
import { MAX_INDEX_BYTES } from "./constants.js";

/**
 * Build a stubbed Response. Defaults to a valid empty seed catalog.
 */
function mockResponse(opts: {
  status?: number;
  contentType?: string;
  body?: string | object;
}): Response {
  const {
    status = 200,
    contentType = "text/plain; charset=utf-8",
    body,
  } = opts;
  const text = typeof body === "string" ? body : JSON.stringify(body ?? {});
  return new Response(text, {
    status,
    headers: { "content-type": contentType },
  });
}

const VALID_INDEX = {
  schemaVersion: 1,
  generatedAt: "2026-05-19T12:00:00Z",
  catalogName: "papia-presets",
  catalogVersion: "0.1.0",
  domains: [],
  presets: [],
};

beforeEach(() => {
  vi.restoreAllMocks();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("fetchIndex — happy path", () => {
  it("returns the parsed CatalogIndex for a valid response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      mockResponse({ body: VALID_INDEX })
    );
    const result = await fetchIndex("https://example.invalid/index.json");
    expect(result.catalogName).toBe("papia-presets");
    expect(result.presets).toEqual([]);
  });

  it("accepts application/json content-type", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      mockResponse({ contentType: "application/json", body: VALID_INDEX })
    );
    await expect(
      fetchIndex("https://example.invalid/index.json")
    ).resolves.toMatchObject({ catalogName: "papia-presets" });
  });
});

describe("fetchIndex — typed errors", () => {
  it("throws CatalogUnavailableError when fetch rejects", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network down"));
    await expect(fetchIndex("https://example.invalid/x.json")).rejects.toThrow(
      CatalogUnavailableError
    );
  });

  it("throws CatalogUnavailableError on non-2xx response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("not found", { status: 404 })
    );
    await expect(fetchIndex("https://example.invalid/x.json")).rejects.toThrow(
      CatalogUnavailableError
    );
  });

  it("throws CatalogPayloadError on text/html content-type (GitHub error page)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      mockResponse({
        contentType: "text/html; charset=utf-8",
        body: "<html>nope</html>",
      })
    );
    await expect(fetchIndex("https://example.invalid/x.json")).rejects.toThrow(
      CatalogPayloadError
    );
  });

  it("throws CatalogPayloadError when payload exceeds MAX_INDEX_BYTES", async () => {
    const oversize = "x".repeat(MAX_INDEX_BYTES + 1);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      mockResponse({ body: oversize })
    );
    await expect(fetchIndex("https://example.invalid/x.json")).rejects.toThrow(
      CatalogPayloadError
    );
  });

  it("attaches kind:oversize detail to the oversize error", async () => {
    const oversize = "x".repeat(MAX_INDEX_BYTES + 1);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      mockResponse({ body: oversize })
    );
    try {
      await fetchIndex("https://example.invalid/x.json");
      throw new Error("expected CatalogPayloadError");
    } catch (err) {
      expect(err).toBeInstanceOf(CatalogPayloadError);
      if (err instanceof CatalogPayloadError) {
        expect(err.detail.kind).toBe("oversize");
        expect(err.detail.limit).toBe(MAX_INDEX_BYTES);
      }
    }
  });

  it("measures size in UTF-8 bytes, not UTF-16 code units", async () => {
    // `ã` is one UTF-16 code unit (.length === 1) but two UTF-8 bytes.
    // A string of `MAX_INDEX_BYTES` such chars would pass a `text.length`
    // check but is `2 * MAX_INDEX_BYTES` bytes on the wire — exactly the
    // regression the byte-length fix prevents.
    const nonAscii = "ã".repeat(MAX_INDEX_BYTES);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      mockResponse({ body: nonAscii })
    );
    try {
      await fetchIndex("https://example.invalid/x.json");
      throw new Error("expected CatalogPayloadError");
    } catch (err) {
      expect(err).toBeInstanceOf(CatalogPayloadError);
      if (err instanceof CatalogPayloadError) {
        expect(err.detail.kind).toBe("oversize");
        expect(err.detail.observed).toBe(MAX_INDEX_BYTES * 2);
      }
    }
  });

  it("throws CatalogParseError on body that is not JSON", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      mockResponse({ body: "this is not json" })
    );
    await expect(fetchIndex("https://example.invalid/x.json")).rejects.toThrow(
      CatalogParseError
    );
  });

  it("throws CatalogSchemaVersionError on schemaVersion mismatch", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      mockResponse({ body: { ...VALID_INDEX, schemaVersion: 2 } })
    );
    try {
      await fetchIndex("https://example.invalid/x.json");
      throw new Error("expected CatalogSchemaVersionError");
    } catch (err) {
      expect(err).toBeInstanceOf(CatalogSchemaVersionError);
      if (err instanceof CatalogSchemaVersionError) {
        expect(err.observed).toBe(2);
        expect(err.expected).toBe(1);
      }
    }
  });

  it("throws CatalogParseError with issues when schema validation fails (no schemaVersion drift)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      mockResponse({
        body: {
          schemaVersion: 1,
          // generatedAt missing — should fail schema validation
          catalogName: "papia-presets",
          catalogVersion: "0.1.0",
          domains: [],
          presets: [],
        },
      })
    );
    try {
      await fetchIndex("https://example.invalid/x.json");
      throw new Error("expected CatalogParseError");
    } catch (err) {
      expect(err).toBeInstanceOf(CatalogParseError);
      if (err instanceof CatalogParseError) {
        expect(err.issues).toBeDefined();
        expect((err.issues ?? []).length).toBeGreaterThan(0);
      }
    }
  });
});

describe("fetchIndex — populated index round-trip", () => {
  it("parses a rich entry with every IndexEntry field present", async () => {
    const populated = {
      schemaVersion: 1,
      generatedAt: "2026-05-19T12:00:00Z",
      catalogName: "papia-presets",
      catalogVersion: "0.2.0",
      domains: ["health"],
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
          dialects: ["santiago"],
          sourceLanguage: "en",
          targetLanguage: "kea",
          authors: [{ name: "Test Author", github: "@test" }],
          alupecValidated: true,
          featured: true,
          minSkrebeVersion: "0.5.0",
          tags: ["clinical"],
          manifestUrl:
            "https://raw.githubusercontent.com/deznode/papia-presets/main/presets/health-basics/manifest.json",
          glossaryUrl:
            "https://raw.githubusercontent.com/deznode/papia-presets/main/presets/health-basics/glossary.json",
          updatedAt: "2026-05-15",
        },
      ],
    };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      mockResponse({ body: populated })
    );
    const result = await fetchIndex("https://example.invalid/x.json");
    expect(result.presets[0]?.id).toBe("health-basics");
    expect(result.presets[0]?.latestVersion).toBe("1.0.0");
    expect(result.presets[0]?.featured).toBe(true);
  });
});
