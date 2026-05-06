// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import {
  PAPIA_CONFIG_VERSION,
  PAPIA_GLOSSARY_VERSION,
  PAPIA_TM_VERSION,
} from "@papia/text-core";
import { useProjectConfig } from "./useProjectConfig";
import type { StorageAdapter } from "@/lib/storage/adapter";

function makeAdapter(files: Record<string, string | null>): StorageAdapter {
  return {
    readFile: vi.fn(async (path: string) => {
      const v = files[path];
      if (v === undefined || v === null) {
        throw new DOMException(`File not found: ${path}`, "NotFoundError");
      }
      return v;
    }),
    // Other methods aren't exercised by the hook; cast for the test.
  } as unknown as StorageAdapter;
}

describe("useProjectConfig", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("starts with loading=true and resolves with all-null when no files exist", async () => {
    const adapter = makeAdapter({});
    const { result } = renderHook(() => useProjectConfig(adapter));

    expect(result.current.loading).toBe(true);
    expect(result.current.config).toBeNull();
    expect(result.current.glossary).toBeNull();
    expect(result.current.tm).toBeNull();

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.config).toBeNull();
    expect(result.current.glossary).toBeNull();
    expect(result.current.tm).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it("loads all three project files when present", async () => {
    const adapter = makeAdapter({
      "papia.config.json": JSON.stringify({
        version: PAPIA_CONFIG_VERSION,
      }),
      "papia.glossary.json": JSON.stringify({
        version: PAPIA_GLOSSARY_VERSION,
        entries: [
          {
            id: "x",
            source: "x",
            targets: ["y"],
            policy: "must",
          },
        ],
      }),
      "papia.tm.json": JSON.stringify({
        version: PAPIA_TM_VERSION,
        entries: [{ source: "Hello", target: "Olá" }],
      }),
    });

    const { result } = renderHook(() => useProjectConfig(adapter));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.config?.version).toBe(PAPIA_CONFIG_VERSION);
    expect(result.current.glossary?.entries).toHaveLength(1);
    expect(result.current.tm?.entries).toHaveLength(1);
    expect(result.current.error).toBeNull();
  });

  it("surfaces parse errors via the error field", async () => {
    const adapter = makeAdapter({
      "papia.glossary.json": "{ broken json",
    });

    const { result } = renderHook(() => useProjectConfig(adapter));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).not.toBeNull();
    expect(result.current.error?.message).toMatch(/papia\.glossary\.json/);
    expect(result.current.glossary).toBeNull();
  });

  it("reloads on window focus", async () => {
    let presence: Record<string, string | null> = {};
    const adapter: StorageAdapter = {
      readFile: vi.fn(async (path: string) => {
        const v = presence[path];
        if (v === undefined || v === null) {
          throw new DOMException(`File not found: ${path}`, "NotFoundError");
        }
        return v;
      }),
    } as unknown as StorageAdapter;

    const { result } = renderHook(() => useProjectConfig(adapter));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.glossary).toBeNull();

    // Simulate user adding a glossary file externally, then refocusing.
    presence = {
      "papia.glossary.json": JSON.stringify({
        version: PAPIA_GLOSSARY_VERSION,
        entries: [],
      }),
    };

    act(() => {
      window.dispatchEvent(new Event("focus"));
    });

    await waitFor(() => {
      expect(result.current.glossary).not.toBeNull();
    });
  });

  it("reload() callback re-fetches without focus", async () => {
    let presence: Record<string, string | null> = {};
    const adapter: StorageAdapter = {
      readFile: vi.fn(async (path: string) => {
        const v = presence[path];
        if (v === undefined || v === null) {
          throw new DOMException(`File not found: ${path}`, "NotFoundError");
        }
        return v;
      }),
    } as unknown as StorageAdapter;

    const { result } = renderHook(() => useProjectConfig(adapter));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.tm).toBeNull();

    presence = {
      "papia.tm.json": JSON.stringify({
        version: PAPIA_TM_VERSION,
        entries: [{ source: "x", target: "y" }],
      }),
    };

    await act(async () => {
      await result.current.reload();
    });

    expect(result.current.tm?.entries).toHaveLength(1);
  });

  it("does not refetch on unmounted component", async () => {
    const adapter = makeAdapter({});
    const { result, unmount } = renderHook(() => useProjectConfig(adapter));

    await waitFor(() => expect(result.current.loading).toBe(false));
    const callCountBefore = (adapter.readFile as ReturnType<typeof vi.fn>).mock
      .calls.length;

    unmount();

    act(() => {
      window.dispatchEvent(new Event("focus"));
    });

    await new Promise((r) => setTimeout(r, 20));
    expect(
      (adapter.readFile as ReturnType<typeof vi.fn>).mock.calls.length
    ).toBe(callCountBefore);
  });

  it("loading state distinct from null fields after load", async () => {
    const adapter = makeAdapter({});
    const { result } = renderHook(() => useProjectConfig(adapter));

    expect(result.current.loading).toBe(true);

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.loading).toBe(false);
    expect(result.current.config).toBeNull();
  });
});
