// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useExternalEditDetection } from "./useExternalEditDetection";
import type { StorageAdapter } from "@/lib/storage/adapter";

function makeAdapter(mtimes: Record<string, number>): StorageAdapter {
  return {
    statFile: vi.fn(async (path: string) => {
      const m = mtimes[path];
      if (m === undefined) {
        throw new DOMException(`File not found: ${path}`, "NotFoundError");
      }
      return { mtime: m };
    }),
  } as unknown as StorageAdapter;
}

describe("useExternalEditDetection", () => {
  it("returns conflict=false when no snapshot is recorded yet", async () => {
    const adapter = makeAdapter({ "a.md": 1000 });
    const { result } = renderHook(() => useExternalEditDetection(adapter));

    const out = await result.current.checkConflict("a.md");

    expect(out.conflict).toBe(false);
    expect(out.snapshotMtime).toBeNull();
    expect(out.currentMtime).toBe(1000);
  });

  it("returns conflict=false when snapshot matches current mtime", async () => {
    const adapter = makeAdapter({ "a.md": 1000 });
    const { result } = renderHook(() => useExternalEditDetection(adapter));

    result.current.captureSnapshot("a.md", 1000);
    const out = await result.current.checkConflict("a.md");

    expect(out.conflict).toBe(false);
    expect(out.snapshotMtime).toBe(1000);
    expect(out.currentMtime).toBe(1000);
  });

  it("returns conflict=true when current mtime is newer than snapshot", async () => {
    const adapter = makeAdapter({ "a.md": 2000 });
    const { result } = renderHook(() => useExternalEditDetection(adapter));

    result.current.captureSnapshot("a.md", 1000);
    const out = await result.current.checkConflict("a.md");

    expect(out.conflict).toBe(true);
    expect(out.snapshotMtime).toBe(1000);
    expect(out.currentMtime).toBe(2000);
  });

  it("returns conflict=false when current mtime equals snapshot (millisecond ties)", async () => {
    const adapter = makeAdapter({ "a.md": 1500 });
    const { result } = renderHook(() => useExternalEditDetection(adapter));

    result.current.captureSnapshot("a.md", 1500);
    const out = await result.current.checkConflict("a.md");

    expect(out.conflict).toBe(false);
  });

  it("does not flag conflict when current is older (clock-skew safety)", async () => {
    const adapter = makeAdapter({ "a.md": 500 });
    const { result } = renderHook(() => useExternalEditDetection(adapter));

    result.current.captureSnapshot("a.md", 1000);
    const out = await result.current.checkConflict("a.md");

    expect(out.conflict).toBe(false);
  });

  it("markAwaitingReload keeps subsequent checks as conflict until captureSnapshot clears it", async () => {
    // Regression for the "toast fires once, autosave stomps the file on the
    // next debounce tick" race: marking awaiting-reload must persist across
    // every subsequent checkConflict call, regardless of mtime, until the
    // user explicitly reloads the file (which calls captureSnapshot).
    const adapter = makeAdapter({ "a.md": 2000 });
    const { result } = renderHook(() => useExternalEditDetection(adapter));

    result.current.captureSnapshot("a.md", 1000);
    const first = await result.current.checkConflict("a.md");
    expect(first.conflict).toBe(true);

    // Simulates the editor's onBeforeWrite path — toast surfaced, mark awaiting.
    result.current.markAwaitingReload("a.md");

    // Next debounce tick: file mtime hasn't changed since the toast, but the
    // hook MUST still report conflict so autosave skips the write.
    const second = await result.current.checkConflict("a.md");
    expect(second.conflict).toBe(true);

    // And the tick after that. (The bug let conflict flip back to false here.)
    const third = await result.current.checkConflict("a.md");
    expect(third.conflict).toBe(true);

    // User reloads the file → editor calls captureSnapshot with the fresh mtime.
    result.current.captureSnapshot("a.md", 2000);
    const fourth = await result.current.checkConflict("a.md");
    expect(fourth.conflict).toBe(false);
  });

  it("markAwaitingReload is scoped per path", async () => {
    const adapter = makeAdapter({ "a.md": 2000, "b.md": 1500 });
    const { result } = renderHook(() => useExternalEditDetection(adapter));

    result.current.captureSnapshot("a.md", 1000);
    result.current.captureSnapshot("b.md", 1500);
    result.current.markAwaitingReload("a.md");

    expect((await result.current.checkConflict("a.md")).conflict).toBe(true);
    // b.md is untouched by the awaiting-reload flag and matches its snapshot.
    expect((await result.current.checkConflict("b.md")).conflict).toBe(false);
  });

  it("forgetSnapshot clears the awaiting-reload flag too", async () => {
    const adapter = makeAdapter({ "a.md": 2000 });
    const { result } = renderHook(() => useExternalEditDetection(adapter));

    result.current.captureSnapshot("a.md", 1000);
    result.current.markAwaitingReload("a.md");
    result.current.forgetSnapshot("a.md");

    // No snapshot, no awaiting flag → fresh open state.
    const out = await result.current.checkConflict("a.md");
    expect(out.conflict).toBe(false);
    expect(out.snapshotMtime).toBeNull();
  });

  it("returns a stable API identity across re-renders (memoization)", () => {
    // Guards against a regression where the consumer's effect deps would
    // re-fire on every render because the hook returned a fresh object.
    const adapter = makeAdapter({ "a.md": 1000 });
    const { result, rerender } = renderHook(() =>
      useExternalEditDetection(adapter)
    );
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });

  it("forgetSnapshot drops the snapshot so next check returns no-snapshot state", async () => {
    const adapter = makeAdapter({ "a.md": 2000 });
    const { result } = renderHook(() => useExternalEditDetection(adapter));

    result.current.captureSnapshot("a.md", 1000);
    result.current.forgetSnapshot("a.md");
    const out = await result.current.checkConflict("a.md");

    expect(out.snapshotMtime).toBeNull();
    expect(out.conflict).toBe(false);
  });

  it("snapshots are scoped per path", async () => {
    const adapter = makeAdapter({ "a.md": 1000, "b.md": 2000 });
    const { result } = renderHook(() => useExternalEditDetection(adapter));

    result.current.captureSnapshot("a.md", 1000);
    // b.md has no snapshot yet; should NOT conflict regardless of mtime.
    const b = await result.current.checkConflict("b.md");
    expect(b.conflict).toBe(false);
    expect(b.snapshotMtime).toBeNull();

    const a = await result.current.checkConflict("a.md");
    expect(a.conflict).toBe(false);
    expect(a.currentMtime).toBe(1000);
  });

  it("propagates errors from adapter.statFile", async () => {
    const adapter = makeAdapter({}); // no files → statFile throws
    const { result } = renderHook(() => useExternalEditDetection(adapter));

    await expect(result.current.checkConflict("missing.md")).rejects.toThrow();
  });
});
