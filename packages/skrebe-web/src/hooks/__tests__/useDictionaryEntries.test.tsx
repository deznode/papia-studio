// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type {
  DictEntry,
  DictMeta,
  DictionaryProvider,
  DictionaryRegistry,
} from "@papia/text-core";
import type { WordCorrection } from "@/lib/storage/db";

/**
 * Tight integration test for `useDictionaryEntries`.
 *
 * Strategy:
 * - Mock `next/navigation` so the hook sees a controllable URL.
 * - Mock `@/lib/dictionary/registry` to return a tiny synthetic registry
 *   (Peace Corps only), avoiding the 3,196-row PC bundle.
 * - Mock `dexie-react-hooks::useLiveQuery` so we can inject correction
 *   rows + collectionEntries snapshots without touching IDB.
 * - Mock `@/hooks/useCollectionRegistry` to a no-op — we exercise the
 *   single-bundled-provider path here; multi-collection wiring lives in
 *   `useDictionaryEntries.multi-collection.test.tsx`.
 *
 * Identity model (spec 048 T-15): `selectedId` and `checkedIds` hold
 * `DictEntry.uid`. Fixtures synthesize `uid = "peace-corps:<headword>"`
 * to mirror BundledProvider's compound. Legacy `?word=X` and bare
 * `?selectedId=X` URL params resolve via `provider.lookup(x)?.uid`.
 */

// ──────────────────────────────────────────────────────────────────────
// next/navigation mock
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
// dexie-react-hooks mock
// `useLiveQuery` is called twice (collectionEntries + corrections); we
// discriminate by the dependency array shape — collectionEntries has
// `[]`; corrections depends on `activeProvider` (length 1).
// ──────────────────────────────────────────────────────────────────────

let collectionEntriesSnapshot: unknown[] = [];
let correctionsSnapshot: WordCorrection[] = [];

vi.mock("dexie-react-hooks", () => ({
  useLiveQuery: vi.fn((_factory: () => unknown, deps?: unknown[]) => {
    if (Array.isArray(deps) && deps.length === 0)
      return collectionEntriesSnapshot;
    return correctionsSnapshot;
  }),
}));

// ──────────────────────────────────────────────────────────────────────
// useCollectionRegistry mock — no-op (this test exercises the
// single-provider path; multi-collection wiring is in T-16).
// ──────────────────────────────────────────────────────────────────────

vi.mock("@/hooks/useCollectionRegistry", () => ({
  useCollectionRegistry: vi.fn(),
}));

// ──────────────────────────────────────────────────────────────────────
// Registry mock — tiny synthetic Peace Corps + empty collection Map
// ──────────────────────────────────────────────────────────────────────

interface SyntheticEntry {
  headword: string;
  pos?: DictEntry["pos"];
  english: string;
  confidence?: 0;
}

function buildEntries(entries: SyntheticEntry[]): DictEntry[] {
  return entries.map((e) => ({
    uid: `peace-corps:${e.headword}`,
    headword: e.headword,
    pos: e.pos ?? null,
    dialects: ["common"],
    definitions: [
      {
        gloss: e.english,
        targetLang: "en",
        pos: e.pos ?? null,
        examples: [],
      },
    ],
    sourceId: "peace-corps",
    ...(e.confidence === 0 ? { confidence: 0 } : {}),
  }));
}

function makeProvider(id: string, entries: DictEntry[]): DictionaryProvider {
  const meta: DictMeta = {
    id,
    name: id,
    shortName: id[0]?.toUpperCase() ?? "?",
    entryCount: entries.length,
    license: "test",
  };
  return {
    meta,
    lookup: (word) => entries.find((e) => e.headword === word.toLowerCase()),
    search: (q) =>
      entries.filter((e) => e.headword.startsWith(q.toLowerCase())),
    listEntries: (offset = 0, limit?: number) =>
      typeof limit === "number"
        ? entries.slice(offset, offset + limit)
        : entries.slice(offset),
  };
}

let testEntries: DictEntry[] = [];

vi.mock("@/lib/dictionary/registry", () => ({
  createSkrebeDictionaryRegistry: () => {
    const pc = makeProvider("peace-corps", testEntries);
    const providers: DictionaryProvider[] = [pc];
    const registry: DictionaryRegistry = {
      register: vi.fn(),
      unregister: vi.fn(),
      getProvider: (id: string) => providers.find((p) => p.meta.id === id),
      listProviders: () => providers.map((p) => p.meta),
    } as unknown as DictionaryRegistry;
    return {
      registry,
      bundledProviders: [pc],
      collectionProviders: new Map(),
    };
  },
}));

// db is touched only inside the useLiveQuery factory which we've stubbed.
vi.mock("@/lib/storage/db", () => ({
  db: {
    collectionEntries: { toArray: () => [] },
    wordCorrections: {
      where: () => ({ equals: () => ({ toArray: () => [] }) }),
    },
  },
}));

// ──────────────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────────────

import { useDictionaryEntries } from "../useDictionaryEntries";

function setupURL(params: Record<string, string>): void {
  currentSearchParams = new URLSearchParams(params);
}

beforeEach(() => {
  vi.useRealTimers();
  routerReplaceMock.mockReset();
  collectionEntriesSnapshot = [];
  correctionsSnapshot = [];
  testEntries = buildEntries([
    { headword: "abi", english: "to open", pos: "verb" },
    { headword: "abu", english: "to swallow", pos: "verb", confidence: 0 },
    { headword: "bati", english: "to hit", pos: "verb" },
    { headword: "kazu", english: "house", pos: "noun" },
  ]);
  setupURL({});
});

afterEach(() => {
  vi.useRealTimers();
});

// ──────────────────────────────────────────────────────────────────────
// Tests
// ──────────────────────────────────────────────────────────────────────

describe("useDictionaryEntries — URL initialization", () => {
  it("reads ?q= into filters.search on first render", () => {
    setupURL({ q: "abi" });
    const { result } = renderHook(() => useDictionaryEntries());
    expect(result.current.filters.search).toBe("abi");
  });

  it("?selectedId=<bare headword> resolves to the bundled uid", () => {
    setupURL({ selectedId: "bati" });
    const { result } = renderHook(() => useDictionaryEntries());
    // PR #116 backward-compat: bare headword in URL resolves through the
    // provider lookup to its uid (spec 048 T-15 / FR-006).
    expect(result.current.selectedId).toBe("peace-corps:bati");
  });

  it("?selectedId=<compound uid> passes through unchanged", () => {
    setupURL({ selectedId: "peace-corps:kazu" });
    const { result } = renderHook(() => useDictionaryEntries());
    expect(result.current.selectedId).toBe("peace-corps:kazu");
  });

  it("legacy ?word=X resolves to provider.lookup(X)?.uid", () => {
    setupURL({ word: "kazu" });
    const { result } = renderHook(() => useDictionaryEntries());
    expect(result.current.selectedId).toBe("peace-corps:kazu");
  });
});

describe("useDictionaryEntries — selection", () => {
  it("default selection picks the first filtered entry (by uid) when none is set", () => {
    const { result } = renderHook(() => useDictionaryEntries());
    expect(result.current.selectedId).toBe("peace-corps:abi");
    expect(result.current.selectedEntry?.headword).toBe("abi");
    expect(result.current.selectedEntry?.uid).toBe("peace-corps:abi");
  });

  it("nextEntry advances and clamps at the end (uid identity)", () => {
    const { result } = renderHook(() => useDictionaryEntries());
    act(() => result.current.setSelectedId("peace-corps:bati"));
    act(() => result.current.nextEntry());
    expect(result.current.selectedId).toBe("peace-corps:kazu");
    act(() => result.current.nextEntry());
    expect(result.current.selectedId).toBe("peace-corps:kazu");
  });

  it("prevEntry retreats and clamps at the start (uid identity)", () => {
    const { result } = renderHook(() => useDictionaryEntries());
    act(() => result.current.setSelectedId("peace-corps:abu"));
    act(() => result.current.prevEntry());
    expect(result.current.selectedId).toBe("peace-corps:abi");
    act(() => result.current.prevEntry());
    expect(result.current.selectedId).toBe("peace-corps:abi");
  });

  it("setSelectedId writes ?selectedId= via router.replace", () => {
    const { result } = renderHook(() => useDictionaryEntries());
    act(() => result.current.setSelectedId("peace-corps:bati"));
    expect(routerReplaceMock).toHaveBeenCalled();
    const lastCall = routerReplaceMock.mock.calls.at(-1)?.[0] as string;
    expect(lastCall).toContain("selectedId=peace-corps");
  });
});

describe("useDictionaryEntries — bulk selection", () => {
  it("toggleChecked adds, then removes (uid identity)", () => {
    const { result } = renderHook(() => useDictionaryEntries());
    act(() => result.current.toggleChecked("peace-corps:abi"));
    expect(result.current.checkedIds.has("peace-corps:abi")).toBe(true);
    act(() => result.current.toggleChecked("peace-corps:abi"));
    expect(result.current.checkedIds.has("peace-corps:abi")).toBe(false);
  });

  it("clearChecked empties the set", () => {
    const { result } = renderHook(() => useDictionaryEntries());
    act(() => result.current.toggleChecked("peace-corps:abi"));
    act(() => result.current.toggleChecked("peace-corps:bati"));
    expect(result.current.checkedIds.size).toBe(2);
    act(() => result.current.clearChecked());
    expect(result.current.checkedIds.size).toBe(0);
  });

  it("checkedEntries resolves the uid set against allEntries", () => {
    const { result } = renderHook(() => useDictionaryEntries());
    act(() => result.current.toggleChecked("peace-corps:abi"));
    act(() => result.current.toggleChecked("peace-corps:bati"));
    expect(result.current.checkedEntries.map((e) => e.headword).sort()).toEqual(
      ["abi", "bati"]
    );
  });
});

describe("useDictionaryEntries — debounced setQuery", () => {
  it("debounces writes by 120ms then calls router.replace with ?q=", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useDictionaryEntries());
    routerReplaceMock.mockClear();

    act(() => result.current.setQuery("abi"));
    // Pre-timeout: no router write yet.
    expect(
      routerReplaceMock.mock.calls.some((c) =>
        (c[0] as string).includes("q=abi")
      )
    ).toBe(false);

    act(() => {
      vi.advanceTimersByTime(120);
    });

    expect(
      routerReplaceMock.mock.calls.some((c) =>
        (c[0] as string).includes("q=abi")
      )
    ).toBe(true);
    expect(result.current.filters.search).toBe("abi");
  });
});

describe("useDictionaryEntries — virtual flag + reviewedAt (W5d)", () => {
  it("`abu` (confidence===0) counts toward needsReview", () => {
    const { result } = renderHook(() => useDictionaryEntries());
    // 4 entries: abu has confidence===0, no correction → 1 needs-review.
    expect(result.current.facets.flagCounts.needsReview).toBe(1);
  });

  it("`reviewedAt` correction suppresses the virtual needs-review", () => {
    correctionsSnapshot = [
      {
        id: "c1",
        sourceId: "peace-corps",
        originalWord: "abu",
        corrections: {},
        flags: [],
        reviewedAt: "2026-05-28T12:00:00.000Z",
        createdAt: "2026-05-28T12:00:00.000Z",
        updatedAt: "2026-05-28T12:00:00.000Z",
      },
    ];
    const { result } = renderHook(() => useDictionaryEntries());
    expect(result.current.facets.flagCounts.needsReview).toBe(0);
  });

  it("explicit `needs-review` flag wins over `reviewedAt`", () => {
    correctionsSnapshot = [
      {
        id: "c1",
        sourceId: "peace-corps",
        originalWord: "abi",
        corrections: {},
        flags: ["needs-review"],
        reviewedAt: "2026-05-28T12:00:00.000Z",
        createdAt: "2026-05-28T12:00:00.000Z",
        updatedAt: "2026-05-28T12:00:00.000Z",
      },
    ];
    const { result } = renderHook(() => useDictionaryEntries());
    // `abu` (virtual, no correction) + `abi` (explicit needs-review) = 2.
    expect(result.current.facets.flagCounts.needsReview).toBe(2);
  });
});

describe("useDictionaryEntries — correction overlay", () => {
  it("headword + english + pos overrides apply to the entry list", () => {
    correctionsSnapshot = [
      {
        id: "c1",
        sourceId: "peace-corps",
        originalWord: "abi",
        corrections: {
          word: "abii",
          english: "to open (corrected)",
          pos: "noun",
        },
        flags: [],
        createdAt: "2026-05-28T12:00:00.000Z",
        updatedAt: "2026-05-28T12:00:00.000Z",
      },
    ];
    const { result } = renderHook(() => useDictionaryEntries());
    const abi = result.current.entries.find((e) => e.headword === "abii");
    expect(abi).toBeDefined();
    expect(abi?.definitions[0]?.gloss).toBe("to open (corrected)");
    expect(abi?.pos).toBe("noun");
  });

  // Regression for spec 047 W7 follow-up #3: DictionaryWorkbench.handleSave
  // and handleMarkResolved compute their Dexie compound-key lookup as
  // `selectedCorrection?.originalWord ?? selectedEntry.headword`. The hook
  // must expose `getCorrectionForWord(overlaidHeadword)` such that the
  // returned `correction.originalWord` is the PRE-correction word — otherwise
  // a second save on a renamed entry would miss the existing row and create
  // a duplicate keyed to the new word.
  it("getCorrectionForWord(overlaidHeadword) returns correction with the pre-rename originalWord", () => {
    correctionsSnapshot = [
      {
        id: "c1",
        sourceId: "peace-corps",
        originalWord: "abi", // stored key
        corrections: { word: "abii" }, // displayed (overlaid) headword
        flags: [],
        createdAt: "2026-05-28T12:00:00.000Z",
        updatedAt: "2026-05-28T12:00:00.000Z",
      },
    ];
    const { result } = renderHook(() => useDictionaryEntries());
    // Resolving via the OVERLAID headword (what selectedEntry.headword would be)
    // must still return the correction row, and `originalWord` must be the
    // pre-rename key needed for the compound-index lookup.
    const correction = result.current.getCorrectionForWord("abii");
    expect(correction).toBeDefined();
    expect(correction?.originalWord).toBe("abi");
    // And resolving via the original headword still works (correctionMap is
    // indexed by both keys per useDictionaryEntries.ts:243-252).
    const sameCorrection = result.current.getCorrectionForWord("abi");
    expect(sameCorrection?.id).toBe(correction?.id);
  });
});
