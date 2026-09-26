// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type {
  DictEntry,
  DictMeta,
  DictionaryProvider,
  DictionaryRegistry,
} from "@papia/text-core";
import type {
  Collection,
  CollectionEntry,
  WordCorrection,
} from "@/lib/storage/db";
import { UserCollectionProvider } from "@/lib/dictionary/user-collection-provider";

/**
 * Spec 065 FR-001 — the default hide for unverified dictionary entries.
 *
 * Scaffolding mirrors `useDictionaryEntries.url-handling.test.tsx`: a bundled
 * provider stub with a working `lookup`, live-query discrimination by factory
 * source, and the `settle()` helper that models Dexie's fresh-array-per-emit
 * semantics (an in-place `meta.entryCount` mutation alone won't re-run the
 * `allEntries` memo).
 *
 * The fixture deliberately mixes verified and unverified rows in ONE dataset so
 * the tests can assert what narrows (the list, the letter rail) against what
 * must not (the toolbar progress, the "Needs review" facet count).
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
// dexie-react-hooks
// ──────────────────────────────────────────────────────────────────────

let collectionsSnapshot: Collection[] | undefined = undefined;
let collectionEntriesSnapshot: CollectionEntry[] | undefined = undefined;
let correctionsSnapshot: WordCorrection[] = [];

vi.mock("dexie-react-hooks", () => ({
  useLiveQuery: vi.fn((factory: () => unknown, _deps?: unknown[]) => {
    const src = factory.toString();
    if (src.includes("collectionEntries")) return collectionEntriesSnapshot;
    if (src.includes("collections")) return collectionsSnapshot;
    return correctionsSnapshot;
  }),
}));

// ──────────────────────────────────────────────────────────────────────
// Bundled-provider stub
// ──────────────────────────────────────────────────────────────────────

/**
 * `kaza` / `agua` are clean; `abajour` and `banana` carry the `confidence: 0`
 * marker that spec 064's extraction leaves on rows with misaligned glosses.
 * `abajour` is the real-world example from the review — a lampshade glossed as
 * a kitchen.
 */
const PC_ENTRIES: DictEntry[] = [
  {
    uid: "peace-corps:kaza",
    headword: "kaza",
    definitions: [{ gloss: "house", targetLang: "en", pos: "noun" }],
    dialects: ["santiago"],
    sourceId: "peace-corps",
    pos: "noun",
    confidence: 1,
  },
  {
    uid: "peace-corps:abajour",
    headword: "abajour",
    definitions: [{ gloss: "kitchen", targetLang: "en", pos: "noun" }],
    dialects: ["santiago"],
    sourceId: "peace-corps",
    pos: "noun",
    confidence: 0,
  },
  {
    uid: "peace-corps:agua",
    headword: "agua",
    definitions: [{ gloss: "water", targetLang: "en", pos: "noun" }],
    dialects: ["santiago"],
    sourceId: "peace-corps",
    pos: "noun",
    confidence: 1,
  },
  {
    uid: "peace-corps:banana",
    headword: "banana",
    definitions: [{ gloss: "chair", targetLang: "en", pos: "noun" }],
    dialects: ["santiago"],
    sourceId: "peace-corps",
    pos: "noun",
    confidence: 0,
  },
];

function makePCProvider(): DictionaryProvider {
  const byHeadword = new Map(
    PC_ENTRIES.map((e) => [e.headword.toLowerCase(), e])
  );
  return {
    meta: {
      id: "peace-corps",
      name: "Peace Corps",
      shortName: "PC",
      entryCount: PC_ENTRIES.length,
      license: "test",
    } as DictMeta,
    lookup: (headword: string) => byHeadword.get(headword.toLowerCase()),
    search: () => [],
    listEntries: (offset = 0, limit = 50) =>
      PC_ENTRIES.slice(offset, offset + limit),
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
          new UserCollectionProvider({ collectionId: row.id, name: row.name })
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

import { useDictionaryEntries } from "../useDictionaryEntries";

// ──────────────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────────────

function collection(id: string, name: string): Collection {
  return {
    id,
    name,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
  };
}

function collectionEntry(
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

function correction(
  originalWord: string,
  fields: Partial<WordCorrection> = {}
): WordCorrection {
  return {
    id: `c-${originalWord}`,
    sourceId: "peace-corps",
    originalWord,
    corrections: {},
    flags: [],
    createdAt: "2026-08-04T00:00:00.000Z",
    updatedAt: "2026-08-04T00:00:00.000Z",
    ...fields,
  };
}

/** Fresh array ref forces the `allEntries` memo to recompute after the
 *  snapshot effect mutated `meta.entryCount` in place. */
function settle(rerender: () => void): void {
  if (collectionEntriesSnapshot !== undefined) {
    collectionEntriesSnapshot = [...collectionEntriesSnapshot];
  }
  rerender();
}

const headwords = (entries: DictEntry[]) => entries.map((e) => e.headword);

beforeEach(() => {
  routerReplaceMock.mockReset();
  pcProvider = makePCProvider();
  testCollectionProviders = new Map();
  collectionsSnapshot = undefined;
  collectionEntriesSnapshot = undefined;
  correctionsSnapshot = [];
  currentSearchParams = new URLSearchParams();
});

// ──────────────────────────────────────────────────────────────────────
// Tests
// ──────────────────────────────────────────────────────────────────────

describe("useDictionaryEntries — default hide (spec 065 FR-001)", () => {
  it("hides confidence-0 entries from a bundled provider by default", () => {
    const { result } = renderHook(() => useDictionaryEntries());
    expect(headwords(result.current.entries)).toEqual(["kaza", "agua"]);
    expect(result.current.totalCount).toBe(2);
    expect(result.current.hiddenCount).toBe(2);
  });

  it("reveals them when the Needs review facet is on", () => {
    const { result } = renderHook(() => useDictionaryEntries());
    act(() => {
      result.current.setFlagFilter({
        review: true,
        ocr: false,
        nonalupec: false,
      });
    });
    expect(headwords(result.current.entries)).toEqual(["abajour", "banana"]);
    expect(result.current.hiddenCount).toBe(0);
  });

  it("reveals them via showHidden()", () => {
    const { result } = renderHook(() => useDictionaryEntries());
    act(() => result.current.showHidden());
    expect(result.current.flagFilter.review).toBe(true);
    expect(headwords(result.current.entries)).toEqual(["abajour", "banana"]);
  });

  it("un-hides an entry once a curator marks it reviewed", () => {
    correctionsSnapshot = [
      correction("abajour", { reviewedAt: "2026-08-04T10:00:00.000Z" }),
    ];
    const { result } = renderHook(() => useDictionaryEntries());
    expect(headwords(result.current.entries)).toEqual([
      "kaza",
      "abajour",
      "agua",
    ]);
    expect(result.current.hiddenCount).toBe(1);
  });
});

describe("useDictionaryEntries — the hide is bundled-only", () => {
  it("does NOT hide flagged entries in a user collection", () => {
    // `UserCollectionProvider` synthesizes `confidence: 0` from the curator's
    // own flags, and every import path lands rows flagged `needs-review`. If
    // the hide applied here, a freshly imported collection would render empty.
    collectionsSnapshot = [collection("c1", "Field trip")];
    collectionEntriesSnapshot = [
      collectionEntry("n1", "c1", "kola", { flags: ["needs-review"] }),
      collectionEntry("n2", "c1", "txeu"),
    ];
    const { result, rerender } = renderHook(() => useDictionaryEntries());
    act(() => result.current.setActiveProvider("c1"));
    settle(rerender);

    expect(headwords(result.current.entries).sort()).toEqual(["kola", "txeu"]);
    expect(result.current.hiddenCount).toBe(0);
  });
});

describe("useDictionaryEntries — totals stay honest", () => {
  it("keeps progress on the full dataset while the list narrows", () => {
    const { result } = renderHook(() => useDictionaryEntries());
    // Hiding is a view filter, not a data change: the toolbar must still
    // report the real split even though the list shows fewer rows.
    expect(result.current.progress.clean).toBe(2);
    expect(result.current.progress.needsReview).toBe(2);
    expect(result.current.totalCount).toBe(2);
  });

  it("keeps the Needs review facet count at the full number", () => {
    // Narrowing this would render "Needs review · 0" and strand the hidden
    // entries behind a checkbox that looks like it has nothing to show.
    const { result } = renderHook(() => useDictionaryEntries());
    expect(result.current.facets.flagCounts.needsReview).toBe(2);
  });

  it("narrows the letter rail to letters that resolve to visible rows", () => {
    const { result } = renderHook(() => useDictionaryEntries());
    // `a` survives via `agua`; `b` (banana) is gone entirely.
    expect([...result.current.facets.letters].sort()).toEqual(["a", "k"]);
  });
});

describe("useDictionaryEntries — deep links pin past the hide", () => {
  it("?word= resolves a hidden entry and keeps it visible", () => {
    currentSearchParams = new URLSearchParams({ word: "abajour" });
    const { result } = renderHook(() => useDictionaryEntries());

    expect(result.current.selectedId).toBe("peace-corps:abajour");
    expect(result.current.selectedEntry?.headword).toBe("abajour");
    expect(headwords(result.current.entries)).toContain("abajour");
    // Only the pinned row is exempted — the other unverified entry stays hidden.
    expect(headwords(result.current.entries)).not.toContain("banana");
    expect(result.current.hiddenCount).toBe(1);
  });

  it("?selectedId= as a bundled compound pins the same way", () => {
    currentSearchParams = new URLSearchParams({
      selectedId: "peace-corps:banana",
    });
    const { result } = renderHook(() => useDictionaryEntries());

    expect(result.current.selectedId).toBe("peace-corps:banana");
    expect(headwords(result.current.entries)).toContain("banana");
    expect(headwords(result.current.entries)).not.toContain("abajour");
  });

  it("?selectedId= as a bare headword resolves then pins", () => {
    currentSearchParams = new URLSearchParams({ selectedId: "abajour" });
    const { result } = renderHook(() => useDictionaryEntries());

    expect(result.current.selectedId).toBe("peace-corps:abajour");
    expect(headwords(result.current.entries)).toContain("abajour");
  });

  it("an unresolvable uid is a no-op, not a crash", () => {
    currentSearchParams = new URLSearchParams({ selectedId: "does-not-exist" });
    const { result } = renderHook(() => useDictionaryEntries());
    expect(headwords(result.current.entries)).toEqual(["kaza", "agua"]);
    expect(result.current.hiddenCount).toBe(2);
  });

  it("drops the pin when the active dataset changes", () => {
    currentSearchParams = new URLSearchParams({ word: "abajour" });
    const { result } = renderHook(() => useDictionaryEntries());
    expect(headwords(result.current.entries)).toContain("abajour");

    act(() => result.current.setActiveProvider("peace-corps"));
    expect(headwords(result.current.entries)).toEqual(["kaza", "agua"]);
  });
});
