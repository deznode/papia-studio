// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import {
  CatalogUnavailableError,
  DEFAULT_CATALOG_URL,
  type CatalogIndex,
} from "@papia/text-core";

// Mock the text-core network call and the local cache service. The hook only
// orchestrates these two — the tests verify the orchestration semantics, not
// either dependency's internals.
const fetchIndexMock = vi.fn();
vi.mock("@papia/text-core", async () => {
  const actual =
    await vi.importActual<typeof import("@papia/text-core")>(
      "@papia/text-core"
    );
  return {
    ...actual,
    fetchIndex: (...args: unknown[]) => fetchIndexMock(...args),
  };
});

const cacheGetMock = vi.fn();
const cacheSetMock = vi.fn();
vi.mock("@/lib/storage/catalog-cache", () => ({
  CatalogCacheService: {
    get: (...args: unknown[]) => cacheGetMock(...args),
    set: (...args: unknown[]) => cacheSetMock(...args),
    clear: vi.fn(),
  },
}));

import { useCatalog } from "./useCatalog";

function makeIndex(overrides: Partial<CatalogIndex> = {}): CatalogIndex {
  return {
    schemaVersion: 1,
    generatedAt: "2026-05-19T00:00:00Z",
    catalogName: "papia-presets",
    catalogVersion: "1.0.0",
    domains: ["health", "education"],
    presets: [],
    ...overrides,
  };
}

describe("useCatalog", () => {
  beforeEach(() => {
    fetchIndexMock.mockReset();
    cacheGetMock.mockReset();
    cacheSetMock.mockReset();
    cacheSetMock.mockResolvedValue(undefined);
    cacheGetMock.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns fresh catalog on success and caches it", async () => {
    const index = makeIndex({ catalogVersion: "2.0.0" });
    fetchIndexMock.mockResolvedValue(index);

    const { result } = renderHook(() => useCatalog());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.catalog).toBeNull();

    await waitFor(
      () => {
        expect(result.current.isLoading).toBe(false);
      },
      { timeout: 1000 }
    );

    expect(result.current.catalog).toBe(index);
    expect(result.current.isStale).toBe(false);
    expect(result.current.error).toBeNull();
    expect(fetchIndexMock).toHaveBeenCalledWith(DEFAULT_CATALOG_URL);
    expect(cacheSetMock).toHaveBeenCalledWith(DEFAULT_CATALOG_URL, index);
  });

  it("falls back to cached index with isStale=true when fetch fails", async () => {
    const cached = makeIndex({ catalogVersion: "1.0.0" });
    fetchIndexMock.mockRejectedValue(
      new CatalogUnavailableError("network down")
    );
    cacheGetMock.mockResolvedValue({
      index: cached,
      fetchedAt: Date.now() - 100,
      stale: false,
    });

    const { result } = renderHook(() => useCatalog());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.catalog).toBe(cached);
    expect(result.current.isStale).toBe(true);
    expect(result.current.error).toBeNull();
    expect(cacheSetMock).not.toHaveBeenCalled();
  });

  it("surfaces fetch error when both fetch and cache fail", async () => {
    const fetchErr = new CatalogUnavailableError("offline");
    fetchIndexMock.mockRejectedValue(fetchErr);
    cacheGetMock.mockResolvedValue(null);

    const { result } = renderHook(() => useCatalog());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.catalog).toBeNull();
    expect(result.current.isStale).toBe(false);
    expect(result.current.error).toBe(fetchErr);
  });

  it("treats a cache-read error like a cache miss (surfaces fetch error)", async () => {
    const fetchErr = new CatalogUnavailableError("offline");
    fetchIndexMock.mockRejectedValue(fetchErr);
    cacheGetMock.mockRejectedValue(new Error("dexie blew up"));

    const { result } = renderHook(() => useCatalog());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.catalog).toBeNull();
    expect(result.current.error).toBe(fetchErr);
  });

  it("non-Error fetch rejection is wrapped in CatalogUnavailableError", async () => {
    fetchIndexMock.mockRejectedValue("plain string");
    cacheGetMock.mockResolvedValue(null);

    const { result } = renderHook(() => useCatalog());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.error).toBeInstanceOf(CatalogUnavailableError);
  });

  it("a cache-write failure does NOT mask a successful fetch", async () => {
    const index = makeIndex();
    fetchIndexMock.mockResolvedValue(index);
    cacheSetMock.mockRejectedValue(new Error("quota exceeded"));

    const { result } = renderHook(() => useCatalog());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.catalog).toBe(index);
    expect(result.current.isStale).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("refetch re-runs the fetch and replaces stale cache result with fresh data", async () => {
    const cached = makeIndex({ catalogVersion: "1.0.0" });
    const fresh = makeIndex({ catalogVersion: "1.1.0" });

    fetchIndexMock.mockRejectedValueOnce(
      new CatalogUnavailableError("offline")
    );
    cacheGetMock.mockResolvedValue({
      index: cached,
      fetchedAt: Date.now() - 100,
      stale: false,
    });

    const { result } = renderHook(() => useCatalog());

    await waitFor(() => {
      expect(result.current.isStale).toBe(true);
    });
    expect(result.current.catalog).toBe(cached);

    fetchIndexMock.mockResolvedValueOnce(fresh);

    await act(async () => {
      await result.current.refetch();
    });

    expect(result.current.catalog).toBe(fresh);
    expect(result.current.isStale).toBe(false);
    expect(result.current.error).toBeNull();
    expect(cacheSetMock).toHaveBeenLastCalledWith(DEFAULT_CATALOG_URL, fresh);
  });

  it("URL change triggers a refetch against the new URL", async () => {
    const indexA = makeIndex({ catalogName: "alpha" });
    const indexB = makeIndex({ catalogName: "beta" });

    fetchIndexMock.mockImplementation((url: string) => {
      if (url === "https://a/index.json") return Promise.resolve(indexA);
      if (url === "https://b/index.json") return Promise.resolve(indexB);
      return Promise.reject(new Error("unexpected url"));
    });

    const { result, rerender } = renderHook(({ url }) => useCatalog(url), {
      initialProps: { url: "https://a/index.json" },
    });

    await waitFor(() => {
      expect(result.current.catalog?.catalogName).toBe("alpha");
    });

    rerender({ url: "https://b/index.json" });

    await waitFor(() => {
      expect(result.current.catalog?.catalogName).toBe("beta");
    });
  });

  it("refetch clears prior error when network recovers (no cached fallback path)", async () => {
    const fetchErr = new CatalogUnavailableError("offline");
    fetchIndexMock.mockRejectedValueOnce(fetchErr);
    cacheGetMock.mockResolvedValue(null);

    const { result } = renderHook(() => useCatalog());

    await waitFor(() => {
      expect(result.current.error).toBe(fetchErr);
    });

    const fresh = makeIndex();
    fetchIndexMock.mockResolvedValueOnce(fresh);

    await act(async () => {
      await result.current.refetch();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.catalog).toBe(fresh);
  });
});
