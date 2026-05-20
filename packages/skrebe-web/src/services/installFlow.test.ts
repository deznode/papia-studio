/**
 * installFlow tests — verify fetch → validate → version-check → adopt →
 * persist orchestration with typed errors at every failure mode
 * (spec-043 T-14).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CatalogPayloadError,
  CatalogUnavailableError,
  PresetValidationError,
  type IndexEntry,
  type PresetGlossaryFile,
  type PresetManifest,
} from "@papia/text-core";

// Mock text-core validators so we drive validation outcomes from the test.
// `adoptPresetEntry` and constants pass through.
const presetManifestValidator = {
  safeParse: vi.fn(),
};
const glossaryFileValidator = {
  safeParse: vi.fn(),
};
vi.mock("@papia/text-core", async () => {
  const actual =
    await vi.importActual<typeof import("@papia/text-core")>(
      "@papia/text-core"
    );
  return {
    ...actual,
    getValidators: async () => ({
      presetManifestValidator,
      glossaryFileValidator,
      catalogIndexValidator: { safeParse: vi.fn() },
    }),
  };
});

// Mock the storage layer — we only verify it was called with the right shape.
const installMock = vi.fn();
vi.mock("@/lib/storage/installed-presets", () => ({
  InstalledPresetService: {
    install: (...args: unknown[]) => installMock(...args),
  },
}));

import {
  installPreset,
  PresetVersionMismatchError,
  getRunningAppVersion,
} from "./installFlow";

function makeIndexEntry(overrides: Partial<IndexEntry> = {}): IndexEntry {
  return {
    id: "test-preset",
    name: "Test Preset",
    description: "Test description",
    domain: "general",
    latestVersion: "1.0.0",
    entryCount: 2,
    dialects: ["santiago"],
    sourceLanguage: "en",
    targetLanguage: "kea",
    authors: [{ name: "Author" }],
    alupecValidated: true,
    featured: false,
    tags: [],
    manifestUrl: "https://example.test/manifest.json",
    glossaryUrl: "https://example.test/glossary.json",
    updatedAt: "2026-05-19",
    ...overrides,
  };
}

function makeManifest(overrides: Partial<PresetManifest> = {}): PresetManifest {
  return {
    schemaVersion: 1,
    id: "test-preset",
    name: "Test Preset",
    description: "Test description",
    domain: "general",
    version: "1.0.0",
    license: "CC-BY-SA-4.0",
    entryCount: 2,
    sourceLanguage: "en",
    targetLanguage: "kea",
    authors: [{ name: "Author" }],
    sources: ["https://example.test/source"],
    createdAt: "2026-05-19",
    updatedAt: "2026-05-19",
    ...overrides,
  };
}

function makeGlossary(): PresetGlossaryFile {
  return {
    schemaVersion: 1,
    entries: [
      {
        source: "hello",
        targets: [{ term: "ola", preferred: true }],
        policy: "must",
      },
      {
        source: "world",
        targets: [{ term: "mundu" }],
        policy: "should",
      },
    ],
  };
}

function jsonResponse(
  body: unknown,
  contentType = "application/json"
): Response {
  const text = JSON.stringify(body);
  return new Response(text, {
    status: 200,
    headers: { "content-type": contentType },
  });
}

const fetchMock = vi.fn();

describe("installPreset", () => {
  beforeEach(() => {
    presetManifestValidator.safeParse.mockReset();
    glossaryFileValidator.safeParse.mockReset();
    installMock.mockReset();
    installMock.mockImplementation(async (record) => record);
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("installs successfully when manifest + glossary are valid", async () => {
    const indexEntry = makeIndexEntry();
    const manifest = makeManifest();
    const glossary = makeGlossary();

    fetchMock
      .mockResolvedValueOnce(jsonResponse(manifest))
      .mockResolvedValueOnce(jsonResponse(glossary));
    presetManifestValidator.safeParse.mockReturnValue({
      success: true,
      data: manifest,
    });
    glossaryFileValidator.safeParse.mockReturnValue({
      success: true,
      data: glossary,
    });

    const before = Date.now();
    const record = await installPreset(indexEntry);
    const after = Date.now();

    expect(record.id).toBe("test-preset");
    expect(record.manifest).toEqual(manifest);
    expect(record.installedVersion).toBe("1.0.0");
    expect(record.installedAt).toBeGreaterThanOrEqual(before);
    expect(record.installedAt).toBeLessThanOrEqual(after);
    expect(record.entries).toHaveLength(2);
    expect(record.entries[0]!.source).toBe("hello");
    expect(record.entries[0]!.targets[0]).toBe("ola");
    expect(installMock).toHaveBeenCalledWith(record);
  });

  it("throws CatalogUnavailableError on manifest network failure", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("network down"));
    await expect(installPreset(makeIndexEntry())).rejects.toBeInstanceOf(
      CatalogUnavailableError
    );
  });

  it("throws CatalogUnavailableError on non-2xx manifest response", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("not found", { status: 404, statusText: "Not Found" })
    );
    await expect(installPreset(makeIndexEntry())).rejects.toBeInstanceOf(
      CatalogUnavailableError
    );
  });

  it("throws CatalogPayloadError when manifest content-type is text/html", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("<html>error</html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      })
    );
    await expect(installPreset(makeIndexEntry())).rejects.toBeInstanceOf(
      CatalogPayloadError
    );
  });

  it("throws PresetValidationError when manifest body is not valid JSON", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("not-json", {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );
    await expect(installPreset(makeIndexEntry())).rejects.toBeInstanceOf(
      PresetValidationError
    );
  });

  it("throws PresetValidationError when manifest fails schema validation", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ wrong: "shape" }));
    presetManifestValidator.safeParse.mockReturnValue({
      success: false,
      error: {
        issues: [{ path: ["id"], message: "Required" }],
      },
    });
    await expect(installPreset(makeIndexEntry())).rejects.toBeInstanceOf(
      PresetValidationError
    );
  });

  it("throws PresetValidationError when manifest id does not match catalog entry id", async () => {
    // A custom or misconfigured catalog could point an entry at a manifest
    // whose `id` differs from the catalog entry's `id`. Installing under
    // `manifest.id` would then orphan update detection (which looks up by
    // catalog `indexEntry.id`) or overwrite an unrelated installed preset
    // that happens to share the manifest id.
    const indexEntry = makeIndexEntry({ id: "catalog-id" });
    const manifest = makeManifest({ id: "different-manifest-id" });
    fetchMock.mockResolvedValueOnce(jsonResponse(manifest));
    presetManifestValidator.safeParse.mockReturnValue({
      success: true,
      data: manifest,
    });

    await expect(installPreset(indexEntry)).rejects.toBeInstanceOf(
      PresetValidationError
    );
    expect(installMock).not.toHaveBeenCalled();
  });

  it("throws PresetVersionMismatchError when minSkrebeVersion exceeds running version", async () => {
    const manifest = makeManifest({ minSkrebeVersion: "9.9.9" });
    fetchMock.mockResolvedValueOnce(jsonResponse(manifest));
    presetManifestValidator.safeParse.mockReturnValue({
      success: true,
      data: manifest,
    });
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "1.0.0");

    await expect(installPreset(makeIndexEntry())).rejects.toBeInstanceOf(
      PresetVersionMismatchError
    );
    vi.unstubAllEnvs();
  });

  it("skips minSkrebeVersion check when running version is not set", async () => {
    const manifest = makeManifest({ minSkrebeVersion: "9.9.9" });
    const glossary = makeGlossary();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(manifest))
      .mockResolvedValueOnce(jsonResponse(glossary));
    presetManifestValidator.safeParse.mockReturnValue({
      success: true,
      data: manifest,
    });
    glossaryFileValidator.safeParse.mockReturnValue({
      success: true,
      data: glossary,
    });
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "");

    const record = await installPreset(makeIndexEntry());
    expect(record.id).toBe("test-preset");
    vi.unstubAllEnvs();
  });

  it("passes minSkrebeVersion check when running version is equal", async () => {
    const manifest = makeManifest({ minSkrebeVersion: "1.0.0" });
    const glossary = makeGlossary();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(manifest))
      .mockResolvedValueOnce(jsonResponse(glossary));
    presetManifestValidator.safeParse.mockReturnValue({
      success: true,
      data: manifest,
    });
    glossaryFileValidator.safeParse.mockReturnValue({
      success: true,
      data: glossary,
    });
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "1.0.0");

    const record = await installPreset(makeIndexEntry());
    expect(record.id).toBe("test-preset");
    vi.unstubAllEnvs();
  });

  it("throws PresetValidationError when glossary fails schema validation", async () => {
    const manifest = makeManifest();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(manifest))
      .mockResolvedValueOnce(jsonResponse({ wrong: "shape" }));
    presetManifestValidator.safeParse.mockReturnValue({
      success: true,
      data: manifest,
    });
    glossaryFileValidator.safeParse.mockReturnValue({
      success: false,
      error: { issues: [{ path: ["entries"], message: "Required" }] },
    });

    await expect(installPreset(makeIndexEntry())).rejects.toBeInstanceOf(
      PresetValidationError
    );
  });

  it("throws CatalogPayloadError when glossary exceeds size cap", async () => {
    const manifest = makeManifest();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(manifest))
      .mockResolvedValueOnce(
        new Response("x".repeat(2_000_000), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );
    presetManifestValidator.safeParse.mockReturnValue({
      success: true,
      data: manifest,
    });

    await expect(installPreset(makeIndexEntry())).rejects.toBeInstanceOf(
      CatalogPayloadError
    );
  });

  it("measures glossary size in UTF-8 bytes, not UTF-16 code units", async () => {
    // `ã` is one UTF-16 code unit (.length === 1) but two UTF-8 bytes.
    // Non-ASCII Kriolu/Portuguese glossary content used to slip past the
    // 1 MB cap because the old check compared `.length` to a byte limit.
    const manifest = makeManifest();
    const nonAsciiBody = "ã".repeat(600_000); // ~1.2 MB UTF-8, length 600k
    fetchMock
      .mockResolvedValueOnce(jsonResponse(manifest))
      .mockResolvedValueOnce(
        new Response(nonAsciiBody, {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );
    presetManifestValidator.safeParse.mockReturnValue({
      success: true,
      data: manifest,
    });

    try {
      await installPreset(makeIndexEntry());
      throw new Error("expected CatalogPayloadError");
    } catch (err) {
      expect(err).toBeInstanceOf(CatalogPayloadError);
      if (err instanceof CatalogPayloadError) {
        expect(err.detail.kind).toBe("oversize");
        expect(err.detail.observed).toBe(1_200_000);
      }
    }
  });

  it("adopts entries via adoptPresetEntry — preferred target first", async () => {
    const manifest = makeManifest();
    const glossary: PresetGlossaryFile = {
      schemaVersion: 1,
      entries: [
        {
          source: "color",
          targets: [{ term: "kor" }, { term: "kolor", preferred: true }],
          policy: "must",
        },
      ],
    };
    fetchMock
      .mockResolvedValueOnce(jsonResponse(manifest))
      .mockResolvedValueOnce(jsonResponse(glossary));
    presetManifestValidator.safeParse.mockReturnValue({
      success: true,
      data: manifest,
    });
    glossaryFileValidator.safeParse.mockReturnValue({
      success: true,
      data: glossary,
    });

    const record = await installPreset(makeIndexEntry());
    expect(record.entries[0]!.targets).toEqual(["kolor", "kor"]);
    expect(record.entries[0]!.targetMeta?.[0]?.preferred).toBe(true);
  });
});

describe("getRunningAppVersion", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns the env value when set", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "1.2.3");
    expect(getRunningAppVersion()).toBe("1.2.3");
  });

  it("returns null when env is unset/empty", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "");
    expect(getRunningAppVersion()).toBeNull();
  });
});
