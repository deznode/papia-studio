// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import type {
  DictEntry,
  DictMeta,
  DictionaryProvider,
  DictionaryRegistry,
} from "@papia/text-core";
import type { Collection, CollectionEntry } from "@/lib/storage/db";
import { UserCollectionProvider } from "@/lib/dictionary/user-collection-provider";

/**
 * URL identity-resolution regression test (spec 048 T-29 / FR-006).
 *
 * Locks the three accepted shapes of `?selectedId=` and the legacy
 * `?word=` shim at `useDictionaryEntries.ts:467-501`:
 *
 *   (a) bundled compound  `peace-corps:kaza`   → used as-is
 *   (b) opaque collection uid (nanoid)          → used as-is
 *   (c) bare-headword legacy `kaza`             → resolved against the
 *                                                  active provider via
 *                                                  `provider.lookup(headword)`
 *
 * Plus the mixed-provider case: `?selectedId=kaza` with `?source=c1`
 * resolves against c1's `UserCollectionProvider`, NOT PC — the picked
 * uid is c1's `row.id` (rename-stable), not `peace-corps:kaza`.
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
// dexie-react-hooks — mirror the multi-collection test's discriminator.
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
// Bundled-provider stub with WORKING lookup (the multi-collection test's
// stub returns undefined — for URL resolution we MUST exercise the real
// `lookup → match.uid` path).
// ──────────────────────────────────────────────────────────────────────

function makePCProviderWithEntries(): DictionaryProvider {
  const entries: DictEntry[] = [
    {
      uid: "peace-corps:kaza",
      headword: "kaza",
      definitions: [{ gloss: "house", targetLang: "en", pos: "noun" }],
      dialects: ["santiago"],
      sourceId: "peace-corps",
      pos: "noun",
    },
    {
      uid: "peace-corps:agua",
      headword: "agua",
      definitions: [{ gloss: "water", targetLang: "en", pos: "noun" }],
      dialects: ["santiago"],
      sourceId: "peace-corps",
      pos: "noun",
    },
  ];
  const byHeadword = new Map(entries.map((e) => [e.headword.toLowerCase(), e]));
  return {
    meta: {
      id: "peace-corps",
      name: "Peace Corps",
      shortName: "P",
      entryCount: entries.length,
      license: "test",
    } as DictMeta,
    lookup: (headword: string) => byHeadword.get(headword.toLowerCase()),
    search: () => [],
    listEntries: (offset = 0, limit = 50) =>
      entries.slice(offset, offset + limit),
  };
}

let pcProvider: DictionaryProvider;
let testCollectionProviders: Map<string, UserCollectionProvider> = new Map();

vi.mock("@/lib/dictionary/registry", () => ({
  createSkrebeDictionaryRegistry: () => {
    const registry: DictionaryRegistry = {
      register: vi.fn(),
      unregister: vi.fn(),
      getProvider: (id: string) => {
        if (id === "peace-corps") return pcProvider;
        return testCollectionProviders.get(id);
      },
      listProviders: () => {
        const out: DictMeta[] = [pcProvider.meta];
        for (const p of testCollectionProviders.values()) out.push(p.meta);
        return out;
      },
    } as unknown as DictionaryRegistry;
    return {
      registry,
      bundledProviders: [pcProvider],
      collectionProviders: testCollectionProviders,
    };
  },
}));

vi.mock("@/hooks/useCollectionRegistry", () => ({
  useCollectionRegistry: (
    _registry: DictionaryRegistry,
    providers: Map<string, UserCollectionProvider>
  ): number => {
    if (!collectionsSnapshot) return 0;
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
      }
    }
    for (const id of providers.keys()) {
      if (!currentIds.has(id)) providers.delete(id);
    }
    return providers.size;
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

/** Same settle helper as the multi-collection test — fresh array ref forces
 *  the `allEntries` memo recompute after the snapshot effect mutated meta. */
function settle(rerender: () => void): void {
  if (collectionEntriesSnapshot !== undefined) {
    collectionEntriesSnapshot = [...collectionEntriesSnapshot];
  }
  rerender();
}

beforeEach(() => {
  routerReplaceMock.mockReset();
  pcProvider = makePCProviderWithEntries();
  testCollectionProviders = new Map();
  collectionsSnapshot = undefined;
  collectionEntriesSnapshot = undefined;
  correctionsSnapshot = [];
  currentSearchParams = new URLSearchParams();
});

// ──────────────────────────────────────────────────────────────────────
// Tests
// ──────────────────────────────────────────────────────────────────────

describe("useDictionaryEntries — URL identity resolution (T-29 / FR-006)", () => {
  describe("?selectedId= shape (a): bundled compound", () => {
    it("?selectedId=peace-corps:kaza is used as-is (lookup miss → pass-through)", () => {
      currentSearchParams = new URLSearchParams({
        selectedId: "peace-corps:kaza",
      });
      const { result } = renderHook(() => useDictionaryEntries());
      expect(result.current.selectedId).toBe("peace-corps:kaza");
    });

    it("compound for a non-existent headword is overwritten by the default-selection fallback", () => {
      // URL-init sets selectedId = "peace-corps:nonexistent" verbatim
      // (lookup miss → pass-through). The next render cycle, the
      // default-selection effect notices the uid isn't in the filtered
      // list and falls back to the first visible entry. This isolates
      // the URL layer from validating against the active dataset.
      currentSearchParams = new URLSearchParams({
        selectedId: "peace-corps:nonexistent",
      });
      const { result } = renderHook(() => useDictionaryEntries());
      expect(result.current.selectedId).toBe("peace-corps:kaza");
    });
  });

  describe("?selectedId= shape (b): opaque collection uid (nanoid)", () => {
    it("?selectedId=<nanoid> is used as-is when active provider is a user collection", () => {
      collectionsSnapshot = [collection("c1", "Field trip")];
      collectionEntriesSnapshot = [entry("nano_abc", "c1", "kola")];
      currentSearchParams = new URLSearchParams({
        source: "c1",
        selectedId: "nano_abc",
      });
      const { result, rerender } = renderHook(() => useDictionaryEntries());
      settle(rerender);
      // `lookup("nano_abc")` on UserCollectionProvider returns undefined
      // (lookup matches by headword, not by row.id) — so the param is
      // passed through. The downstream `selectedEntry` memo resolves it
      // by uid against the materialized entry list.
      expect(result.current.activeProvider).toBe("c1");
      expect(result.current.selectedId).toBe("nano_abc");
      expect(result.current.selectedEntry?.headword).toBe("kola");
    });
  });

  describe("?selectedId= shape (c): bare-headword legacy fallback", () => {
    it("?selectedId=kaza on PC active resolves to compound `peace-corps:kaza`", () => {
      currentSearchParams = new URLSearchParams({ selectedId: "kaza" });
      const { result } = renderHook(() => useDictionaryEntries());
      expect(result.current.activeProvider).toBe("peace-corps");
      expect(result.current.selectedId).toBe("peace-corps:kaza");
    });

    it("?selectedId=kaza with ?source=peace-corps still resolves via the same path", () => {
      currentSearchParams = new URLSearchParams({
        source: "peace-corps",
        selectedId: "kaza",
      });
      const { result } = renderHook(() => useDictionaryEntries());
      expect(result.current.selectedId).toBe("peace-corps:kaza");
    });

    it("bare headword with no lookup match falls back to first visible entry", () => {
      // URL-init writes selectedId = "unknownword" verbatim (lookup miss);
      // default-selection then re-resolves to first visible.
      currentSearchParams = new URLSearchParams({ selectedId: "unknownword" });
      const { result } = renderHook(() => useDictionaryEntries());
      expect(result.current.activeProvider).toBe("peace-corps");
      // First entry in the PC fixture (kaza, agua in that array order).
      expect(result.current.selectedId).toBe("peace-corps:kaza");
    });
  });

  describe("Mixed active-provider: bare headword resolves against the named source", () => {
    it("?selectedId=kola with ?source=c1 resolves to c1's row.id, NOT peace-corps:kola", () => {
      collectionsSnapshot = [collection("c1", "Field trip")];
      collectionEntriesSnapshot = [
        entry("nano_kola_in_c1", "c1", "kola", { english: "to glue" }),
      ];
      currentSearchParams = new URLSearchParams({
        source: "c1",
        selectedId: "kola",
      });
      const { result, rerender } = renderHook(() => useDictionaryEntries());
      settle(rerender);
      expect(result.current.activeProvider).toBe("c1");
      // Critical: resolves against c1's UserCollectionProvider lookup,
      // which returns DictEntry with uid = row.id (nanoid). NOT the
      // synthetic `peace-corps:kola` shape.
      expect(result.current.selectedId).toBe("nano_kola_in_c1");
    });

    it("?selectedId=kaza with ?source=c1 where c1 has no `kaza` falls through", () => {
      collectionsSnapshot = [collection("c1", "Field trip")];
      collectionEntriesSnapshot = [entry("nano_kola_in_c1", "c1", "kola")];
      currentSearchParams = new URLSearchParams({
        source: "c1",
        selectedId: "kaza",
      });
      const { result, rerender } = renderHook(() => useDictionaryEntries());
      settle(rerender);
      // c1's lookup("kaza") → undefined. Param is used as-is, then the
      // default-selection effect picks the first c1 entry (kola → nano_kola_in_c1).
      expect(result.current.activeProvider).toBe("c1");
      expect(result.current.selectedId).toBe("nano_kola_in_c1");
    });
  });

  describe("Legacy ?word= shim (spec-047 PR #116 fix #2 — preserved by spec 048)", () => {
    it("?word=kaza resolves to peace-corps:kaza via lookup → match.uid", () => {
      currentSearchParams = new URLSearchParams({ word: "kaza" });
      const { result } = renderHook(() => useDictionaryEntries());
      expect(result.current.selectedId).toBe("peace-corps:kaza");
    });

    it("?word=kola with ?source=c1 resolves to c1's row.id", () => {
      collectionsSnapshot = [collection("c1", "Field trip")];
      collectionEntriesSnapshot = [entry("nano_kola_in_c1", "c1", "kola")];
      currentSearchParams = new URLSearchParams({
        source: "c1",
        word: "kola",
      });
      const { result, rerender } = renderHook(() => useDictionaryEntries());
      settle(rerender);
      expect(result.current.activeProvider).toBe("c1");
      expect(result.current.selectedId).toBe("nano_kola_in_c1");
    });

    it("?word=unknownword on PC falls through to default-selection", () => {
      currentSearchParams = new URLSearchParams({ word: "unknownword" });
      const { result } = renderHook(() => useDictionaryEntries());
      // The ?word= branch only writes selectedId when lookup hits — on miss,
      // selectedId stays null through URL-init and default-selection picks
      // the first visible entry (kaza, first in the PC fixture array).
      expect(result.current.selectedId).toBe("peace-corps:kaza");
    });

    it("?selectedId= and ?word= together — selectedId wins (selectedId branch runs first)", () => {
      currentSearchParams = new URLSearchParams({
        selectedId: "peace-corps:kaza",
        word: "agua",
      });
      const { result } = renderHook(() => useDictionaryEntries());
      expect(result.current.selectedId).toBe("peace-corps:kaza");
    });
  });
});
