// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import type {
  DictMeta,
  DictionaryProvider,
  DictionaryRegistry,
} from "@papia/text-core";
import { CommunityProvider } from "@/lib/dictionary/community-provider";
import type { UserWord } from "@/lib/storage/db";

/**
 * Integration test for the `CommunityProvider` ↔ `useLiveQuery` wiring inside
 * `useDictionaryEntries` (spec 047 Wave 7 follow-up #1).
 *
 * What's covered that the existing `useDictionaryEntries.test.tsx` does NOT:
 *
 * - The existing test stubs the Community provider with a `vi.fn()` for
 *   `setSnapshot`, so it never exercises the snapshot effect's actual
 *   mutation onto `meta.entryCount`, nor the dependent `allEntries`
 *   memo recomputation.
 * - The existing `CommunityProvider` test (`community-provider.test.ts`)
 *   verifies the provider in isolation but never plugs it into the hook.
 *
 * This file plugs a **real** `new CommunityProvider()` into the registry mock
 * and drives `useLiveQuery` through the same test-controllable snapshot the
 * existing `useDictionaryEntries.test.tsx` uses. We then walk the hook's
 * publicly observable surface (`entries`, `providers`, `facets.flagCounts`)
 * to verify the wiring is correct end-to-end.
 *
 * Render-cycle note: `community.setSnapshot` runs in a `useEffect`, so its
 * mutation to `meta.entryCount` lands AFTER the render whose `allEntries`
 * memo computed against `provider.listEntries(0, oldEntryCount)`. The memo
 * only recomputes when `userWordsQuery` gets a new reference (W7/T-33 — the
 * intentional dep documented in `useDictionaryEntries.ts:262-268`). In
 * production this is fine because Dexie's `liveQuery` emits a fresh array on
 * every change, so the next emit settles the entries. In a synchronous test
 * we have to simulate that next emit by reassigning `userWordsSnapshot` to a
 * fresh array reference and calling `rerender()`. The `settle()` helper
 * encapsulates that.
 */

// ──────────────────────────────────────────────────────────────────────
// next/navigation mock — controllable URL
// ──────────────────────────────────────────────────────────────────────

const routerReplaceMock = vi.fn();
let currentSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: routerReplaceMock, push: vi.fn() }),
  useSearchParams: () => currentSearchParams,
  usePathname: () => "/dictionary",
}));

// ──────────────────────────────────────────────────────────────────────
// dexie-react-hooks mock — discriminate userWords vs corrections by
// dep-array shape, matching the existing `useDictionaryEntries.test.tsx`.
// ──────────────────────────────────────────────────────────────────────

let userWordsSnapshot: UserWord[] | undefined = undefined;
let correctionsSnapshot: unknown[] = [];

vi.mock("dexie-react-hooks", () => ({
  useLiveQuery: vi.fn((_factory: () => unknown, deps?: unknown[]) => {
    if (Array.isArray(deps) && deps.length === 0) return userWordsSnapshot;
    return correctionsSnapshot;
  }),
}));

// ──────────────────────────────────────────────────────────────────────
// Registry mock — closes over a single REAL `CommunityProvider` instance
// per test, recreated in `beforeEach`. The PC slot is a tiny stub because
// the focus is the community wiring, not PC entries.
// ──────────────────────────────────────────────────────────────────────

let testCommunity: CommunityProvider;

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
    const providers: DictionaryProvider[] = [pc, testCommunity];
    const registry: DictionaryRegistry = {
      register: vi.fn(),
      getProvider: (id: string) => providers.find((p) => p.meta.id === id),
      listProviders: () => providers.map((p) => p.meta),
    } as unknown as DictionaryRegistry;
    return { registry, community: testCommunity };
  },
}));

// `db` is touched only inside `useLiveQuery` factory bodies, which the
// dexie-react-hooks mock above intercepts before the factory runs.
vi.mock("@/lib/storage/db", () => ({
  db: {
    userWords: { toArray: () => [] },
    wordCorrections: {
      where: () => ({ equals: () => ({ toArray: () => [] }) }),
    },
  },
}));

// ──────────────────────────────────────────────────────────────────────
// Hook under test (imported after mocks declare).
// ──────────────────────────────────────────────────────────────────────

import { useDictionaryEntries } from "../useDictionaryEntries";

// ──────────────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────────────

function row(partial: Partial<UserWord> & Pick<UserWord, "word">): UserWord {
  return {
    id: partial.id ?? partial.word,
    word: partial.word,
    english: partial.english,
    pos: partial.pos,
    dialect: partial.dialect,
    createdAt: partial.createdAt ?? "2026-01-01T00:00:00.000Z",
    source: partial.source ?? "user",
    notes: partial.notes,
    flags: partial.flags,
    example: partial.example,
  };
}

/**
 * Simulate Dexie firing a fresh `liveQuery` emit by reassigning
 * `userWordsSnapshot` to a NEW array reference (same content) and
 * re-rendering. This lets the `allEntries` memo recompute against the
 * `meta.entryCount` that the previous render's snapshot effect just
 * mutated into place.
 */
function settle(rerender: () => void): void {
  if (userWordsSnapshot !== undefined) {
    userWordsSnapshot = [...userWordsSnapshot];
  }
  rerender();
}

beforeEach(() => {
  routerReplaceMock.mockReset();
  testCommunity = new CommunityProvider();
  userWordsSnapshot = undefined; // mirrors Dexie's pre-emit state
  correctionsSnapshot = [];
  currentSearchParams = new URLSearchParams({ source: "community" });
});

// ──────────────────────────────────────────────────────────────────────
// Tests
// ──────────────────────────────────────────────────────────────────────

describe("useDictionaryEntries — CommunityProvider snapshot wiring (W7 follow-up #1)", () => {
  it("undefined snapshot (Dexie pre-emit) → community has 0 entries, effect short-circuits", () => {
    userWordsSnapshot = undefined;
    const { result } = renderHook(() => useDictionaryEntries());
    expect(result.current.activeProvider).toBe("community");
    expect(result.current.entries).toHaveLength(0);
    expect(result.current.totalCount).toBe(0);
    // Effect guard `if (userWordsQuery)` should keep meta untouched.
    expect(testCommunity.meta.entryCount).toBe(0);
  });

  it("empty snapshot (Dexie fired with no userWords) → meta updates in place, entries empty", () => {
    userWordsSnapshot = [];
    const { result } = renderHook(() => useDictionaryEntries());
    expect(result.current.entries).toHaveLength(0);
    expect(testCommunity.meta.entryCount).toBe(0);
  });

  it("populated snapshot → setSnapshot mutates meta.entryCount on the live provider", () => {
    userWordsSnapshot = [row({ word: "abi" }), row({ word: "bati" })];
    renderHook(() => useDictionaryEntries());
    // Effect runs after commit; the mutation must land on the SAME object
    // the registry is holding (so the sidebar pill updates without a
    // re-register).
    expect(testCommunity.meta.entryCount).toBe(2);
  });

  it("after a fresh useLiveQuery emit, entries reflect the snapshot via allEntries memo recompute", () => {
    userWordsSnapshot = [
      row({ word: "abi", english: "to open", pos: "verb" }),
      row({ word: "bati", english: "to hit", pos: "verb" }),
    ];
    const { result, rerender } = renderHook(() => useDictionaryEntries());

    // Initial render: `allEntries` captured meta.entryCount=0, so entries
    // are empty even though the snapshot effect just ran. Dexie's next
    // emit gives us a fresh array ref, which the W7/T-33 dep picks up.
    settle(rerender);

    expect(result.current.totalCount).toBe(2);
    expect(result.current.entries.map((e) => e.headword).sort()).toEqual([
      "abi",
      "bati",
    ]);
  });

  it("adding a row to userWordsSnapshot grows entries on the next render cycle", () => {
    userWordsSnapshot = [row({ word: "abi" })];
    const { result, rerender } = renderHook(() => useDictionaryEntries());
    settle(rerender);
    expect(result.current.totalCount).toBe(1);

    // Simulate `db.userWords.put({ word: "bati" })` followed by Dexie's
    // next liveQuery emit.
    userWordsSnapshot = [...userWordsSnapshot, row({ word: "bati" })];
    rerender(); // first rerender: effect mutates meta to 2, memo still stale
    settle(rerender); // second emit settles the memo

    expect(result.current.totalCount).toBe(2);
    expect(testCommunity.meta.entryCount).toBe(2);
  });

  it("removing a row from userWordsSnapshot shrinks entries on the next render cycle", () => {
    userWordsSnapshot = [
      row({ word: "abi" }),
      row({ word: "bati" }),
      row({ word: "kazu" }),
    ];
    const { result, rerender } = renderHook(() => useDictionaryEntries());
    settle(rerender);
    expect(result.current.totalCount).toBe(3);

    userWordsSnapshot = [row({ word: "abi" })];
    rerender();
    settle(rerender);

    expect(result.current.totalCount).toBe(1);
    expect(testCommunity.meta.entryCount).toBe(1);
  });

  it("listed providers see the updated entryCount via the in-place meta mutation", () => {
    userWordsSnapshot = [
      row({ word: "abi" }),
      row({ word: "bati" }),
      row({ word: "kazu" }),
    ];
    const { result } = renderHook(() => useDictionaryEntries());
    // `providers` is `registry.listProviders()` — derived from the SAME
    // meta object that `setSnapshot` mutates, so it reflects entryCount
    // even without a snapshot-driven re-render.
    const community = result.current.providers.find(
      (p) => p.id === "community"
    );
    expect(community?.entryCount).toBe(3);
  });

  it("`needs-review` flag on a userWord propagates through wiring to facets.flagCounts.needsReview", () => {
    userWordsSnapshot = [
      row({ word: "abi", flags: ["needs-review"] }),
      row({ word: "bati" }),
    ];
    const { result, rerender } = renderHook(() => useDictionaryEntries());
    settle(rerender);

    // The flag becomes `confidence: 0` in CommunityProvider.toEntry, which
    // the hook then maps to the virtual `needs-review` facet (ADR-0011).
    expect(result.current.facets.flagCounts.needsReview).toBe(1);
  });

  it("`ocr-artifact` flag also surfaces as needsReview (parity with PC virtual channel)", () => {
    userWordsSnapshot = [row({ word: "abi", flags: ["ocr-artifact"] })];
    const { result, rerender } = renderHook(() => useDictionaryEntries());
    settle(rerender);
    expect(result.current.facets.flagCounts.needsReview).toBe(1);
  });

  it("unflagged userWords don't pollute the needsReview facet", () => {
    userWordsSnapshot = [
      row({ word: "abi" }),
      row({ word: "bati" }),
      row({ word: "kazu" }),
    ];
    const { result, rerender } = renderHook(() => useDictionaryEntries());
    settle(rerender);
    expect(result.current.facets.flagCounts.needsReview).toBe(0);
  });
});
