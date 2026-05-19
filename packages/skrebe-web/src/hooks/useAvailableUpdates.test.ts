// @vitest-environment jsdom
/**
 * useAvailableUpdates tests — verifies the cross-reference between installed
 * presets and the live catalog (spec-043 T-19, FR-006).
 *
 * Both dependencies (`useInstalledPresets`, `useCatalog`) are mocked: this
 * hook is pure orchestration, so testing the orchestration with stubbed
 * inputs is the cheapest path to coverage. Their internals are tested
 * separately.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import type {
  CatalogIndex,
  IndexEntry,
  InstalledPreset,
  PresetManifest,
} from "@papia/text-core";

const useInstalledPresetsMock = vi.fn();
const useCatalogMock = vi.fn();

vi.mock("./useInstalledPresets", () => ({
  useInstalledPresets: () => useInstalledPresetsMock(),
}));

vi.mock("./useCatalog", () => ({
  useCatalog: () => useCatalogMock(),
}));

import { useAvailableUpdates } from "./useAvailableUpdates";

function makeIndexEntry(overrides: Partial<IndexEntry> = {}): IndexEntry {
  return {
    id: "test-preset",
    name: "Test Preset",
    description: "Test",
    domain: "general",
    latestVersion: "1.0.0",
    entryCount: 1,
    dialects: ["santiago"],
    sourceLanguage: "en",
    targetLanguage: "kea",
    authors: [],
    alupecValidated: true,
    featured: false,
    tags: [],
    manifestUrl: "https://example.test/manifest.json",
    glossaryUrl: "https://example.test/glossary.json",
    updatedAt: "2026-05-19",
    ...overrides,
  };
}

function makeInstalled(
  overrides: Partial<InstalledPreset> = {}
): InstalledPreset {
  const manifest: PresetManifest = {
    schemaVersion: 1,
    id: "test-preset",
    name: "Test Preset",
    description: "Test",
    domain: "general",
    version: "1.0.0",
    license: "CC-BY-SA-4.0",
    entryCount: 1,
    sourceLanguage: "en",
    targetLanguage: "kea",
    authors: [],
    sources: [],
    createdAt: "2026-05-19",
    updatedAt: "2026-05-19",
  };
  return {
    id: "test-preset",
    manifest,
    entries: [],
    installedAt: 0,
    installedVersion: "1.0.0",
    ...overrides,
  };
}

function makeCatalog(entries: IndexEntry[]): CatalogIndex {
  return {
    schemaVersion: 1,
    generatedAt: "2026-05-19T00:00:00Z",
    catalogName: "papia-presets",
    catalogVersion: "1.0.0",
    domains: ["general"],
    presets: entries,
  };
}

function setStubs(opts: {
  installed?: InstalledPreset[];
  installedLoading?: boolean;
  catalog?: CatalogIndex | null;
  catalogLoading?: boolean;
}): void {
  useInstalledPresetsMock.mockReturnValue({
    installed: opts.installed ?? [],
    byId: new Map(),
    isLoading: opts.installedLoading ?? false,
  });
  useCatalogMock.mockReturnValue({
    catalog: opts.catalog ?? null,
    isLoading: opts.catalogLoading ?? false,
    isStale: false,
    error: null,
    refetch: vi.fn(),
  });
}

describe("useAvailableUpdates", () => {
  beforeEach(() => {
    useInstalledPresetsMock.mockReset();
    useCatalogMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns an empty result when nothing is installed", () => {
    setStubs({ installed: [], catalog: makeCatalog([]) });
    const { result } = renderHook(() => useAvailableUpdates());
    expect(result.current.rows).toEqual([]);
    expect(result.current.updates).toEqual([]);
    expect(result.current.count).toBe(0);
    expect(result.current.isLoading).toBe(false);
  });

  it("flags hasUpdate=true when catalog has a newer latestVersion", () => {
    setStubs({
      installed: [makeInstalled({ installedVersion: "1.0.0" })],
      catalog: makeCatalog([makeIndexEntry({ latestVersion: "1.1.0" })]),
    });
    const { result } = renderHook(() => useAvailableUpdates());
    expect(result.current.rows).toHaveLength(1);
    expect(result.current.rows[0]!.hasUpdate).toBe(true);
    expect(result.current.count).toBe(1);
    expect(result.current.updates[0]!.catalogEntry?.latestVersion).toBe(
      "1.1.0"
    );
  });

  it("flags hasUpdate=false when versions match", () => {
    setStubs({
      installed: [makeInstalled({ installedVersion: "2.0.0" })],
      catalog: makeCatalog([makeIndexEntry({ latestVersion: "2.0.0" })]),
    });
    const { result } = renderHook(() => useAvailableUpdates());
    expect(result.current.rows[0]!.hasUpdate).toBe(false);
    expect(result.current.count).toBe(0);
  });

  it("does NOT flag a downgrade as an update (installed > latest)", () => {
    // Local install is ahead of the catalog — e.g. side-loaded prerelease.
    setStubs({
      installed: [makeInstalled({ installedVersion: "2.0.0" })],
      catalog: makeCatalog([makeIndexEntry({ latestVersion: "1.0.0" })]),
    });
    const { result } = renderHook(() => useAvailableUpdates());
    expect(result.current.rows[0]!.hasUpdate).toBe(false);
    expect(result.current.count).toBe(0);
  });

  it("returns catalogEntry=null when an installed preset is no longer in the catalog", () => {
    setStubs({
      installed: [makeInstalled({ id: "orphan" })],
      catalog: makeCatalog([]),
    });
    const { result } = renderHook(() => useAvailableUpdates());
    expect(result.current.rows).toHaveLength(1);
    expect(result.current.rows[0]!.catalogEntry).toBeNull();
    expect(result.current.rows[0]!.hasUpdate).toBe(false);
  });

  it("treats catalog=null (load/fetch failure) as no updates without throwing", () => {
    setStubs({
      installed: [makeInstalled()],
      catalog: null,
    });
    const { result } = renderHook(() => useAvailableUpdates());
    expect(result.current.rows[0]!.catalogEntry).toBeNull();
    expect(result.current.rows[0]!.hasUpdate).toBe(false);
    expect(result.current.count).toBe(0);
  });

  it("propagates isLoading from either dependency", () => {
    setStubs({
      installed: [],
      installedLoading: true,
      catalog: null,
      catalogLoading: false,
    });
    const { result: r1 } = renderHook(() => useAvailableUpdates());
    expect(r1.current.isLoading).toBe(true);

    setStubs({
      installed: [],
      installedLoading: false,
      catalog: null,
      catalogLoading: true,
    });
    const { result: r2 } = renderHook(() => useAvailableUpdates());
    expect(r2.current.isLoading).toBe(true);

    setStubs({
      installed: [],
      installedLoading: false,
      catalog: makeCatalog([]),
      catalogLoading: false,
    });
    const { result: r3 } = renderHook(() => useAvailableUpdates());
    expect(r3.current.isLoading).toBe(false);
  });

  it("handles multiple installed presets — mixed update states", () => {
    setStubs({
      installed: [
        makeInstalled({ id: "a", installedVersion: "1.0.0" }),
        makeInstalled({ id: "b", installedVersion: "2.0.0" }),
        makeInstalled({ id: "c", installedVersion: "3.0.0" }),
      ],
      catalog: makeCatalog([
        makeIndexEntry({ id: "a", latestVersion: "1.1.0" }), // update
        makeIndexEntry({ id: "b", latestVersion: "2.0.0" }), // match
        // c omitted — orphan
      ]),
    });
    const { result } = renderHook(() => useAvailableUpdates());
    expect(result.current.rows).toHaveLength(3);
    expect(result.current.count).toBe(1);
    expect(result.current.updates[0]!.installed.id).toBe("a");
  });
});
