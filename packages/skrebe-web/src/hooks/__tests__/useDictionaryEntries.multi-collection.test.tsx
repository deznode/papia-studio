// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type {
  DictMeta,
  DictionaryProvider,
  DictionaryRegistry,
} from "@papia/text-core";
import type { Collection, CollectionEntry } from "@/lib/storage/db";
import { UserCollectionProvider } from "@/lib/dictionary/user-collection-provider";

/**
 * Multi-collection snapshot wiring test (spec 048 T-14 + T-16).
 *
 * Plugs **real** `UserCollectionProvider` instances into the registry mock
 * and drives both livequeries (collectionEntries + collections) through
 * controllable snapshots. Verifies the per-`collectionId` snapshot dispatch
 * from `useDictionaryEntries` lands the right rows on the right provider —
 * the core W3 invariant.
 *
 * Render-cycle note (mirrors spec-047 W7 follow-up #1):
 *
 *   `useEffect` runs after commit, so the snapshot effect's mutation to
 *   `provider.meta.entryCount` lands AFTER the render whose `allEntries`
 *   memo computed against `provider.listEntries(0, oldEntryCount)`. The
 *   memo only recomputes when `collectionEntriesQuery` gets a fresh array
 *   reference (W7/T-33 invariant, preserved in T-14). Dexie emits a fresh
 *   array on every change in production; in test we simulate this via the
 *   `settle()` helper.
 */

// ──────────────────────────────────────────────────────────────────────
// next/navigation — controllable URL.
// ──────────────────────────────────────────────────────────────────────

const routerReplaceMock = vi.fn();
let currentSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useSearchParams: () => currentSearchParams,
}));
// The hook takes its router and pathname from the locale-aware barrel.
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace: routerReplaceMock, push: vi.fn() }),
  usePathname: () => "/dictionary",
}));

// ──────────────────────────────────────────────────────────────────────
// dexie-react-hooks — three queries to discriminate:
//   - collectionEntries  : factory toString matches "collectionEntries"
//   - collections        : factory toString matches "collections.toArray"
//                          (only inside useCollectionRegistry)
//   - corrections        : remaining cases
//
// The factory test runs once per call to identify which query is in flight.
// ──────────────────────────────────────────────────────────────────────

let collectionsSnapshot: Collection[] | undefined = undefined;
let collectionEntriesSnapshot: CollectionEntry[] | undefined = undefined;
let correctionsSnapshot: unknown[] = [];

vi.mock("dexie-react-hooks", () => ({
  useLiveQuery: vi.fn((factory: () => unknown, _deps?: unknown[]) => {
    const src = factory.toString();
    if (src.includes("collectionEntries")) return collectionEntriesSnapshot;
    if (src.includes("collections")) return collectionsSnapshot;
    return correctionsSnapshot;
  }),
}));

// ──────────────────────────────────────────────────────────────────────
// Registry mock — closes over a shared `collectionProviders` Map. The
// hook's `useCollectionRegistry` mock below populates this Map directly
// to mirror what the real hook does on each collections livequery emit.
// ──────────────────────────────────────────────────────────────────────

let testCollectionProviders: Map<string, UserCollectionProvider> = new Map();

function makeStubPCProvider(): DictionaryProvider {
  return {
    meta: {
      id: "peace-corps",
      name: "Peace Corps",
      shortName: "P",
      entryCount: 0,
      license: "test",
    } as DictMeta,
    lookup: () => undefined,
    search: () => [],
    listEntries: () => [],
  };
}

vi.mock("@/lib/dictionary/registry", () => ({
  createSkrebeDictionaryRegistry: () => {
    const pc = makeStubPCProvider();
    const registry: DictionaryRegistry = {
      register: vi.fn(),
      unregister: vi.fn(),
      getProvider: (id: string) => {
        if (id === "peace-corps") return pc;
        return testCollectionProviders.get(id);
      },
      listProviders: () => {
        const out: DictMeta[] = [pc.meta];
        for (const p of testCollectionProviders.values()) out.push(p.meta);
        return out;
      },
    } as unknown as DictionaryRegistry;
    return {
      registry,
      bundledProviders: [pc],
      collectionProviders: testCollectionProviders,
    };
  },
}));

// useCollectionRegistry mock — mirror the real hook's reconciliation
// behavior against `collectionsSnapshot`. Add newcomers; remove drops.
// Returns a monotonic version counter (spec 048 W6/T-29.5 hotfix) so
// `useDictionaryEntries`'s `providers` memo recomputes after the registry
// has been mutated, even when only `db.collections` changed (an empty
// collection create doesn't emit on `db.collectionEntries`).
//
// The mock's reconciliation runs SYNCHRONOUSLY during render — different
// from the real hook (whose reconciler is a `useEffect`) — but the
// counter is still load-bearing as the memo dep that locks in the
// reactive contract.
vi.mock("@/hooks/useCollectionRegistry", () => ({
  useCollectionRegistry: (
    _registry: DictionaryRegistry,
    providers: Map<string, UserCollectionProvider>
  ): number => {
    if (!collectionsSnapshot) return 0;
    let bumped = 0;
    const currentIds = new Set(collectionsSnapshot.map((r) => r.id));
    for (const row of collectionsSnapshot) {
      if (!providers.has(row.id)) {
        providers.set(
          row.id,
          new UserCollectionProvider({
            collectionId: row.id,
            name: row.name,
          })
        );
        bumped += 1;
      }
    }
    for (const id of providers.keys()) {
      if (!currentIds.has(id)) {
        providers.delete(id);
        bumped += 1;
      }
    }
    return bumped + providers.size;
  },
}));

vi.mock("@/lib/storage/db", () => ({
  db: {
    collections: { toArray: () => [] },
    collectionEntries: { toArray: () => [] },
    wordCorrections: {
      where: () => ({ equals: () => ({ toArray: () => [] }) }),
    },
  },
}));

// ──────────────────────────────────────────────────────────────────────
// Hook + helpers
// ──────────────────────────────────────────────────────────────────────

import { useDictionaryEntries } from "../useDictionaryEntries";

function collection(id: string, name: string): Collection {
  return {
    id,
    name,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
  };
}

function entry(
  id: string,
  collectionId: string,
  word: string,
  extras: Partial<CollectionEntry> = {}
): CollectionEntry {
  return {
    id,
    collectionId,
    word,
    english: extras.english,
    pos: extras.pos,
    dialect: extras.dialect,
    example: extras.example,
    notes: extras.notes,
    flags: extras.flags,
    createdAt: extras.createdAt ?? 1_700_000_000_000,
  };
}

/**
 * Simulate Dexie firing a fresh emit by reassigning
 * `collectionEntriesSnapshot` to a NEW array reference (same content) and
 * re-rendering. Lets the `allEntries` memo recompute against the
 * `meta.entryCount` that the previous render's snapshot effect just
 * mutated into place.
 */
function settle(rerender: () => void): void {
  if (collectionEntriesSnapshot !== undefined) {
    collectionEntriesSnapshot = [...collectionEntriesSnapshot];
  }
  rerender();
}

beforeEach(() => {
  routerReplaceMock.mockReset();
  testCollectionProviders = new Map();
  collectionsSnapshot = undefined;
  collectionEntriesSnapshot = undefined;
  correctionsSnapshot = [];
  currentSearchParams = new URLSearchParams();
});

// ──────────────────────────────────────────────────────────────────────
// Tests
// ──────────────────────────────────────────────────────────────────────

describe("useDictionaryEntries — multi-collection snapshot wiring (T-14)", () => {
  it("groups collection entries by collectionId and dispatches setSnapshot per provider", () => {
    collectionsSnapshot = [
      collection("c1", "Default"),
      collection("c2", "Field trip"),
    ];
    collectionEntriesSnapshot = [
      entry("e1", "c1", "abi"),
      entry("e2", "c1", "bati"),
      entry("e3", "c2", "kola"),
      entry("e4", "c2", "djonti"),
      entry("e5", "c2", "fadiga"),
    ];
    renderHook(() => useDictionaryEntries());
    expect(testCollectionProviders.size).toBe(2);
    expect(testCollectionProviders.get("c1")?.meta.entryCount).toBe(2);
    expect(testCollectionProviders.get("c2")?.meta.entryCount).toBe(3);
  });

  it("snapshots are correctly scoped — c1's rows do not leak into c2", () => {
    collectionsSnapshot = [
      collection("c1", "Default"),
      collection("c2", "Field trip"),
    ];
    collectionEntriesSnapshot = [
      entry("a1", "c1", "abi"),
      entry("b1", "c2", "kola"),
    ];
    renderHook(() => useDictionaryEntries());
    const c1 = testCollectionProviders.get("c1");
    const c2 = testCollectionProviders.get("c2");
    expect(c1?.lookup("abi")?.uid).toBe("a1");
    expect(c1?.lookup("kola")).toBeUndefined();
    expect(c2?.lookup("kola")?.uid).toBe("b1");
    expect(c2?.lookup("abi")).toBeUndefined();
  });

  it("provider with no rows in the snapshot receives an empty array (entryCount → 0)", () => {
    collectionsSnapshot = [
      collection("c1", "Default"),
      collection("c2", "Empty"),
    ];
    collectionEntriesSnapshot = [entry("e1", "c1", "abi")];
    renderHook(() => useDictionaryEntries());
    expect(testCollectionProviders.get("c1")?.meta.entryCount).toBe(1);
    expect(testCollectionProviders.get("c2")?.meta.entryCount).toBe(0);
  });

  it("adding a 3rd collection between emits registers a 3rd provider with its scoped snapshot", () => {
    collectionsSnapshot = [collection("c1", "Default")];
    collectionEntriesSnapshot = [entry("e1", "c1", "abi")];
    const { rerender } = renderHook(() => useDictionaryEntries());
    expect(testCollectionProviders.size).toBe(1);

    // New collection lands first via the collections livequery.
    collectionsSnapshot = [
      collection("c1", "Default"),
      collection("c2", "Field trip"),
    ];
    collectionEntriesSnapshot = [
      entry("e1", "c1", "abi"),
      entry("e2", "c2", "kola"),
      entry("e3", "c2", "djonti"),
    ];
    rerender();

    expect(testCollectionProviders.size).toBe(2);
    expect(testCollectionProviders.get("c2")?.meta.entryCount).toBe(2);
  });

  it("instance stability — adding a 2nd collection preserves the 1st provider's reference", () => {
    collectionsSnapshot = [collection("c1", "Default")];
    collectionEntriesSnapshot = [entry("e1", "c1", "abi")];
    const { rerender } = renderHook(() => useDictionaryEntries());
    const c1Ref = testCollectionProviders.get("c1");
    expect(c1Ref).toBeDefined();

    collectionsSnapshot = [
      collection("c1", "Default"),
      collection("c2", "Field trip"),
    ];
    collectionEntriesSnapshot = [
      entry("e1", "c1", "abi"),
      entry("e2", "c2", "kola"),
    ];
    rerender();

    // Critical invariant: spec-047 W7/T-31 requires the provider ref stay
    // stable so `useState` lazy init doesn't churn. The reconciler only
    // ever instantiates for new ids; existing ids only `setSnapshot`.
    expect(testCollectionProviders.get("c1")).toBe(c1Ref);
  });

  it("removing a collection drops its provider from the Map", () => {
    collectionsSnapshot = [
      collection("c1", "Default"),
      collection("c2", "Field trip"),
    ];
    collectionEntriesSnapshot = [
      entry("e1", "c1", "abi"),
      entry("e2", "c2", "kola"),
    ];
    const { rerender } = renderHook(() => useDictionaryEntries());
    expect(testCollectionProviders.size).toBe(2);

    collectionsSnapshot = [collection("c1", "Default")];
    collectionEntriesSnapshot = [entry("e1", "c1", "abi")];
    rerender();

    expect(testCollectionProviders.size).toBe(1);
    expect(testCollectionProviders.has("c2")).toBe(false);
  });

  it("listProviders reflects bundled + collection providers in insertion order", () => {
    collectionsSnapshot = [
      collection("c1", "Default"),
      collection("c2", "Field trip"),
    ];
    collectionEntriesSnapshot = [];
    const { result } = renderHook(() => useDictionaryEntries());
    const ids = result.current.providers.map((p) => p.id);
    expect(ids).toEqual(["peace-corps", "c1", "c2"]);
  });

  it("entries surface for the active user-collection provider after a fresh emit", () => {
    collectionsSnapshot = [collection("c1", "Default")];
    collectionEntriesSnapshot = [
      entry("e1", "c1", "abi", { english: "to open", pos: "verb" }),
      entry("e2", "c1", "bati", { english: "to hit", pos: "verb" }),
    ];
    currentSearchParams = new URLSearchParams({ source: "c1" });
    const { result, rerender } = renderHook(() => useDictionaryEntries());

    // First render: `allEntries` captured meta.entryCount=0, so the
    // workbench shows empty. Dexie's next emit (fresh array ref) settles
    // the W7/T-33 dep.
    settle(rerender);

    expect(result.current.activeProvider).toBe("c1");
    expect(result.current.totalCount).toBe(2);
    expect(result.current.entries.map((e) => e.headword).sort()).toEqual([
      "abi",
      "bati",
    ]);
  });

  it("REGRESSION (W6/T-29.5): creating a NEW EMPTY collection refreshes the `providers` list", () => {
    // The bug discovered during T-31 smoke: when a curator creates a new
    // collection via the NewCollectionModal, Dexie gets the row but the
    // sidebar's My Collections group stays stuck on the empty-state hint.
    // Root cause was the `providers` useMemo depending ONLY on
    // `collectionEntriesQuery` — an empty-collection create only emits on
    // `db.collections`, never on `db.collectionEntries`. The hotfix wires
    // `useCollectionRegistry`'s return value (a Collection[] snapshot)
    // into the memo deps. This test locks in that contract.
    collectionsSnapshot = [];
    collectionEntriesSnapshot = [];
    const { result, rerender } = renderHook(() => useDictionaryEntries());
    expect(result.current.collectionProviders).toEqual([]);

    // Simulate the NewCollectionModal create handler: ONLY db.collections
    // emits a fresh snapshot; db.collectionEntries does NOT (no entries
    // were added). Pre-hotfix the providers memo stayed stale here.
    collectionsSnapshot = [collection("c_new", "Field trip")];
    rerender();

    expect(result.current.collectionProviders.map((p) => p.id)).toEqual([
      "c_new",
    ]);
    expect(result.current.collectionProviders[0]?.name).toBe("Field trip");
  });

  it("`needs-review` flag on a collection entry propagates to facets.flagCounts.needsReview", () => {
    collectionsSnapshot = [collection("c1", "Default")];
    collectionEntriesSnapshot = [
      entry("e1", "c1", "abi", { flags: ["needs-review"] }),
      entry("e2", "c1", "bati"),
    ];
    currentSearchParams = new URLSearchParams({ source: "c1" });
    const { result, rerender } = renderHook(() => useDictionaryEntries());
    settle(rerender);
    expect(result.current.facets.flagCounts.needsReview).toBe(1);
  });
});

// #220 — the import dialog selects the new collection as soon as its Dexie
// transaction commits, which is before either livequery has emitted it, so
// the id is not registered yet on the render that activates it.
describe("activating a collection before it is registered (#220)", () => {
  it("lists the collection's entries once it registers, without reselecting", () => {
    collectionsSnapshot = [];
    collectionEntriesSnapshot = [];
    const { result, rerender } = renderHook(() => useDictionaryEntries());

    act(() => result.current.setActiveProvider("imported"));
    expect(result.current.activeProvider).toBe("imported");

    // Both livequeries now emit the committed import.
    collectionsSnapshot = [collection("imported", "pw-words")];
    collectionEntriesSnapshot = [
      entry("e1", "imported", "kaza", { english: "house" }),
    ];
    // One render only, and no `settle()`: after an import nothing else emits,
    // so the list must catch up on its own once the snapshot lands.
    rerender();

    expect(result.current.totalCount).toBe(1);
    expect(result.current.entries.map((e) => e.headword)).toEqual(["kaza"]);
  });
});
