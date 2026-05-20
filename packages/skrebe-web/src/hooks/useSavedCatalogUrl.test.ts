// @vitest-environment jsdom
/**
 * useSavedCatalogUrl tests — verifies the hook reads
 * `settingsService.getCatalogUrl()` once on mount and surfaces it for
 * downstream `useAvailableUpdates` / `useCatalog` calls (spec-043 PR #97
 * follow-up).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { DEFAULT_CATALOG_URL } from "@papia/text-core";

const getCatalogUrlMock = vi.fn();

vi.mock("@/services/settingsService", () => ({
  settingsService: {
    getCatalogUrl: () => getCatalogUrlMock(),
  },
}));

import { useSavedCatalogUrl } from "./useSavedCatalogUrl";

describe("useSavedCatalogUrl", () => {
  beforeEach(() => {
    getCatalogUrlMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns DEFAULT_CATALOG_URL synchronously before the read settles", () => {
    // Pending promise — the Dexie read never resolves during this assertion.
    getCatalogUrlMock.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useSavedCatalogUrl());
    expect(result.current).toBe(DEFAULT_CATALOG_URL);
  });

  it("returns the stored override once settingsService resolves", async () => {
    const override = "https://my-org.example/catalog.json";
    getCatalogUrlMock.mockResolvedValue(override);
    const { result } = renderHook(() => useSavedCatalogUrl());
    await waitFor(() => {
      expect(result.current).toBe(override);
    });
    expect(getCatalogUrlMock).toHaveBeenCalledTimes(1);
  });

  it("returns DEFAULT_CATALOG_URL when the stored value equals the default", async () => {
    getCatalogUrlMock.mockResolvedValue(DEFAULT_CATALOG_URL);
    const { result } = renderHook(() => useSavedCatalogUrl());
    await waitFor(() => {
      expect(result.current).toBe(DEFAULT_CATALOG_URL);
    });
  });
});
