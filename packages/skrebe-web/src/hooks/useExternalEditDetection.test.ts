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

  it("acknowledgeConflict updates the snapshot to the new mtime", async () => {
    const adapter = makeAdapter({ "a.md": 2000 });
    const { result } = renderHook(() => useExternalEditDetection(adapter));

    result.current.captureSnapshot("a.md", 1000);
    const first = await result.current.checkConflict("a.md");
    expect(first.conflict).toBe(true);

    result.current.acknowledgeConflict("a.md", first.currentMtime);
    const second = await result.current.checkConflict("a.md");
    expect(second.conflict).toBe(false);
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
