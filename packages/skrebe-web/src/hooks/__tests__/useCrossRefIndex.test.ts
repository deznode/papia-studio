// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import type { GlossaryEntry } from "@papia/text-core";
import type { Collection, CollectionEntry } from "@/lib/storage/db";

/**
 * Reactivity + memoization tests for `useCrossRefIndex` (spec 049 T-07).
 *
 * The hook composes a single `useLiveQuery` over three Dexie tables
 * (`globalGlossary`, `collections`, `collectionEntries`) and memoizes
 * `buildCrossRefIndex(...)` on the aggregated snapshot identity. We mock
 * `dexie-react-hooks` and return controllable snapshots — Dexie's contract is
 * "factory result is stored as state; identity changes when any subscribed
 * table changes" — so for unit testing we simulate the resolved state.
 *
 * The FR-002 "≤100ms" target is delivered structurally by `useLiveQuery`
 * itself; what's verifiable at unit level is (a) the hook responds to a new
 * snapshot, (b) it does NOT rebuild when nothing changed (memo), and (c) it
 * subscribes to ONLY the three tables (no `userPreferences` cascade).
 */

interface DexieSnapshot {
  glossary: GlossaryEntry[];
  collections: Collection[];
  entries: CollectionEntry[];
}

let dexieSnapshot: DexieSnapshot | undefined = undefined;
const useLiveQueryMock = vi.fn();

vi.mock("dexie-react-hooks", () => ({
  useLiveQuery: (factory: () => unknown, deps?: unknown[]) => {
    useLiveQueryMock(factory, deps);
    return dexieSnapshot;
  },
}));

vi.mock("@/lib/storage/db", () => ({
  db: {
    globalGlossary: { toArray: async () => [] },
    collections: { toArray: async () => [] },
    collectionEntries: { toArray: async () => [] },
  },
}));

import { useCrossRefIndex } from "../useCrossRefIndex";

function gloss(
  source: string,
  targets: string[] = [`${source}-t`]
): GlossaryEntry {
  return { id: source, source, targets, policy: "must" };
}

function col(id: string, name: string): Collection {
  return { id, name, createdAt: 0, updatedAt: 0 };
}

function ent(collectionId: string, word: string, id?: string): CollectionEntry {
  return {
    id: id ?? `${collectionId}:${word}`,
    collectionId,
    word,
    createdAt: 0,
  };
}

beforeEach(() => {
  dexieSnapshot = undefined;
  useLiveQueryMock.mockClear();
});

describe("useCrossRefIndex", () => {
  it("returns null during first load (snapshot undefined)", () => {
    dexieSnapshot = undefined;
    const { result } = renderHook(() => useCrossRefIndex());
    expect(result.current).toBeNull();
  });

  it("returns a built CrossRefIndex once the snapshot resolves", () => {
    dexieSnapshot = {
      glossary: [gloss("Hello", ["olá"])],
      collections: [col("c1", "Coll A")],
      entries: [ent("c1", "olá")],
    };
    const { result } = renderHook(() => useCrossRefIndex());
    expect(result.current).not.toBeNull();
    expect(result.current!.glossaryByEnglishKey["hello"]).toBeDefined();
    expect(result.current!.hitsByHeadword["olá"]).toHaveLength(1);
    expect(result.current!.hitsByHeadword["olá"]![0]).toMatchObject({
      collectionId: "c1",
      collectionName: "Coll A",
    });
  });

  it("returns the same reference across re-renders when the snapshot is stable", () => {
    dexieSnapshot = {
      glossary: [gloss("hi")],
      collections: [col("c1", "C1")],
      entries: [ent("c1", "oi")],
    };
    const { result, rerender } = renderHook(() => useCrossRefIndex());
    const first = result.current;
    expect(first).not.toBeNull();
    rerender();
    expect(result.current).toBe(first);
  });

  it("rebuilds the index when the glossary snapshot changes", () => {
    const initial: DexieSnapshot = {
      glossary: [gloss("hi")],
      collections: [col("c1", "C1")],
      entries: [ent("c1", "oi")],
    };
    dexieSnapshot = initial;
    const { result, rerender } = renderHook(() => useCrossRefIndex());
    const first = result.current;

    dexieSnapshot = { ...initial, glossary: [gloss("hi"), gloss("bye")] };
    rerender();

    expect(result.current).not.toBe(first);
    expect(result.current!.glossaryByEnglishKey["bye"]).toBeDefined();
  });

  it("rebuilds the index when the collectionEntries snapshot changes", () => {
    const initial: DexieSnapshot = {
      glossary: [],
      collections: [col("c1", "C1")],
      entries: [ent("c1", "oi")],
    };
    dexieSnapshot = initial;
    const { result, rerender } = renderHook(() => useCrossRefIndex());
    const first = result.current;

    dexieSnapshot = {
      ...initial,
      entries: [...initial.entries, ent("c1", "tudu")],
    };
    rerender();

    expect(result.current).not.toBe(first);
    expect(result.current!.hitsByHeadword["tudu"]).toHaveLength(1);
  });

  it("rebuilds the index when the collections snapshot changes (rename)", () => {
    const initial: DexieSnapshot = {
      glossary: [],
      collections: [col("c1", "Old")],
      entries: [ent("c1", "oi")],
    };
    dexieSnapshot = initial;
    const { result, rerender } = renderHook(() => useCrossRefIndex());
    const first = result.current;

    dexieSnapshot = { ...initial, collections: [col("c1", "New")] };
    rerender();

    expect(result.current).not.toBe(first);
    expect(result.current!.hitsByHeadword["oi"]![0]!.collectionName).toBe(
      "New"
    );
  });

  it("subscribes via a single useLiveQuery (no userPreferences cascade)", () => {
    dexieSnapshot = { glossary: [], collections: [], entries: [] };
    renderHook(() => useCrossRefIndex());
    expect(useLiveQueryMock).toHaveBeenCalledTimes(1);
  });
});
