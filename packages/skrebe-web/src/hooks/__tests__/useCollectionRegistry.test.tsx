// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import type { DictionaryRegistry } from "@papia/text-core";
import type { Collection } from "@/lib/storage/db";
import { UserCollectionProvider } from "@/lib/dictionary/user-collection-provider";

/**
 * Reconciliation test for `useCollectionRegistry` (spec 048 T-12).
 *
 * Drives a controllable `db.collections` snapshot through the hook and
 * asserts:
 *
 * - First emit with empty snapshot → no register/unregister calls.
 * - Adding a row → exactly one register, provider stored in the Map.
 * - Adding a second row → only the new provider is registered; the first
 *   instance is preserved by reference (no re-instantiation).
 * - Removing a row → unregister called for the removed id.
 * - Same id set across emits → register/unregister NOT called (no-thrash).
 * - Renaming a row (same id, new name) → provider.meta.name updated in
 *   place without a register/unregister cycle.
 */

// ──────────────────────────────────────────────────────────────────────
// dexie-react-hooks mock — controllable single snapshot.
// ──────────────────────────────────────────────────────────────────────

let collectionsSnapshot: Collection[] | undefined = undefined;

vi.mock("dexie-react-hooks", () => ({
  useLiveQuery: vi.fn((_factory: () => unknown, _deps?: unknown[]) => {
    return collectionsSnapshot;
  }),
}));

// `db` is touched only inside the useLiveQuery factory body, which the
// mock above intercepts before the factory ever runs.
vi.mock("@/lib/storage/db", () => ({
  db: {
    collections: { toArray: () => [] },
  },
}));

// ──────────────────────────────────────────────────────────────────────
// Hook + helpers
// ──────────────────────────────────────────────────────────────────────

import { useCollectionRegistry } from "../useCollectionRegistry";

function makeStubRegistry(): DictionaryRegistry & {
  register: ReturnType<typeof vi.fn>;
  unregister: ReturnType<typeof vi.fn>;
} {
  return {
    register: vi.fn(),
    unregister: vi.fn(),
    getProvider: vi.fn(),
    listProviders: vi.fn(() => []),
    lookup: vi.fn(() => []),
    search: vi.fn(() => []),
  } as unknown as DictionaryRegistry & {
    register: ReturnType<typeof vi.fn>;
    unregister: ReturnType<typeof vi.fn>;
  };
}

function collection(
  id: string,
  name: string,
  extras: Partial<Collection> = {}
): Collection {
  return {
    id,
    name,
    createdAt: extras.createdAt ?? 1_700_000_000_000,
    updatedAt: extras.updatedAt ?? 1_700_000_000_000,
    license: extras.license,
    description: extras.description,
  };
}

beforeEach(() => {
  collectionsSnapshot = undefined;
});

// ──────────────────────────────────────────────────────────────────────
// Tests
// ──────────────────────────────────────────────────────────────────────

describe("useCollectionRegistry — reconciliation", () => {
  it("undefined snapshot (pre-emit) → no register/unregister calls", () => {
    collectionsSnapshot = undefined;
    const registry = makeStubRegistry();
    const providers = new Map<string, UserCollectionProvider>();
    renderHook(() => useCollectionRegistry(registry, providers));
    expect(registry.register).not.toHaveBeenCalled();
    expect(registry.unregister).not.toHaveBeenCalled();
    expect(providers.size).toBe(0);
  });

  it("empty snapshot (no collections yet) → no register, empty Map", () => {
    collectionsSnapshot = [];
    const registry = makeStubRegistry();
    const providers = new Map<string, UserCollectionProvider>();
    renderHook(() => useCollectionRegistry(registry, providers));
    expect(registry.register).not.toHaveBeenCalled();
    expect(providers.size).toBe(0);
  });

  it("adding a collection → register called once, provider stored in Map", () => {
    collectionsSnapshot = [collection("default-user-collection", "My words")];
    const registry = makeStubRegistry();
    const providers = new Map<string, UserCollectionProvider>();
    renderHook(() => useCollectionRegistry(registry, providers));
    expect(registry.register).toHaveBeenCalledTimes(1);
    expect(providers.size).toBe(1);
    expect(providers.get("default-user-collection")?.meta.name).toBe(
      "My words"
    );
  });

  it("adding a second collection → only the new one is registered; first instance preserved by ref", () => {
    collectionsSnapshot = [collection("c1", "First")];
    const registry = makeStubRegistry();
    const providers = new Map<string, UserCollectionProvider>();
    const { rerender } = renderHook(() =>
      useCollectionRegistry(registry, providers)
    );
    expect(registry.register).toHaveBeenCalledTimes(1);
    const firstProviderRef = providers.get("c1");
    expect(firstProviderRef).toBeDefined();

    collectionsSnapshot = [
      collection("c1", "First"),
      collection("c2", "Second"),
    ];
    rerender();

    expect(registry.register).toHaveBeenCalledTimes(2);
    expect(providers.size).toBe(2);
    // Critical instance-stability invariant: c1's provider is the SAME
    // object reference. The hook only `setSnapshot`s existing providers,
    // never re-creates them.
    expect(providers.get("c1")).toBe(firstProviderRef);
  });

  it("removing a collection → unregister called for removed id", () => {
    collectionsSnapshot = [
      collection("c1", "First"),
      collection("c2", "Second"),
    ];
    const registry = makeStubRegistry();
    const providers = new Map<string, UserCollectionProvider>();
    const { rerender } = renderHook(() =>
      useCollectionRegistry(registry, providers)
    );
    expect(registry.register).toHaveBeenCalledTimes(2);

    collectionsSnapshot = [collection("c1", "First")];
    rerender();

    expect(registry.unregister).toHaveBeenCalledTimes(1);
    expect(registry.unregister).toHaveBeenCalledWith("c2");
    expect(providers.size).toBe(1);
    expect(providers.has("c2")).toBe(false);
  });

  it("no-thrash: same id set across emits → no register/unregister calls", () => {
    collectionsSnapshot = [
      collection("c1", "First"),
      collection("c2", "Second"),
    ];
    const registry = makeStubRegistry();
    const providers = new Map<string, UserCollectionProvider>();
    const { rerender } = renderHook(() =>
      useCollectionRegistry(registry, providers)
    );
    expect(registry.register).toHaveBeenCalledTimes(2);

    // Dexie fires a fresh array reference each emit, even when ids are
    // unchanged. The hook MUST short-circuit on Map-identity comparison.
    collectionsSnapshot = [
      collection("c1", "First"),
      collection("c2", "Second"),
    ];
    rerender();
    collectionsSnapshot = [
      collection("c1", "First"),
      collection("c2", "Second"),
    ];
    rerender();

    expect(registry.register).toHaveBeenCalledTimes(2);
    expect(registry.unregister).not.toHaveBeenCalled();
  });

  it("rename: same id, new name → meta.name updated in place, no register/unregister", () => {
    collectionsSnapshot = [collection("c1", "Old name")];
    const registry = makeStubRegistry();
    const providers = new Map<string, UserCollectionProvider>();
    const { rerender } = renderHook(() =>
      useCollectionRegistry(registry, providers)
    );
    const providerRef = providers.get("c1");
    const metaRef = providerRef?.meta;
    expect(providerRef?.meta.name).toBe("Old name");
    expect(registry.register).toHaveBeenCalledTimes(1);

    collectionsSnapshot = [collection("c1", "New name")];
    rerender();

    expect(providers.get("c1")).toBe(providerRef);
    expect(providerRef?.meta).toBe(metaRef);
    expect(providerRef?.meta.name).toBe("New name");
    expect(registry.register).toHaveBeenCalledTimes(1);
    expect(registry.unregister).not.toHaveBeenCalled();
  });

  it("add + remove in a single emit → exactly one register + one unregister", () => {
    collectionsSnapshot = [collection("c1", "First")];
    const registry = makeStubRegistry();
    const providers = new Map<string, UserCollectionProvider>();
    const { rerender } = renderHook(() =>
      useCollectionRegistry(registry, providers)
    );
    expect(registry.register).toHaveBeenCalledTimes(1);

    // Swap c1 out for c2 in a single emit.
    collectionsSnapshot = [collection("c2", "Second")];
    rerender();

    expect(registry.register).toHaveBeenCalledTimes(2);
    expect(registry.unregister).toHaveBeenCalledTimes(1);
    expect(registry.unregister).toHaveBeenCalledWith("c1");
    expect(providers.size).toBe(1);
    expect(providers.has("c2")).toBe(true);
    expect(providers.has("c1")).toBe(false);
  });
});
