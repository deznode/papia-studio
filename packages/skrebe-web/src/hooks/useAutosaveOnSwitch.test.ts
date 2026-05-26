// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useAutosaveOnSwitch } from "./useAutosaveOnSwitch";
import type { StorageAdapter } from "@/lib/storage/adapter";

function makeAdapter(): {
  adapter: StorageAdapter;
  writeFile: ReturnType<typeof vi.fn>;
} {
  const writeFile = vi.fn(async () => {});
  const adapter = { writeFile } as unknown as StorageAdapter;
  return { adapter, writeFile };
}

/**
 * Advance fake timers by `ms` and flush microtasks so async writes that were
 * scheduled by the timer have a chance to resolve before assertions run.
 * Using `waitFor` would deadlock because it relies on real timers.
 */
async function advance(ms: number): Promise<void> {
  await act(async () => {
    vi.advanceTimersByTime(ms);
    // Flush microtasks queued by setTimeout callbacks (writeFile resolves).
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("useAutosaveOnSwitch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("does not flush before the debounce delay", async () => {
    const { adapter, writeFile } = makeAdapter();

    renderHook(() =>
      useAutosaveOnSwitch({
        adapter,
        activePath: "a.md",
        content: "hello",
        delay: 500,
      })
    );

    await advance(400);
    expect(writeFile).not.toHaveBeenCalled();
  });

  it("flushes after the debounce delay elapses", async () => {
    const { adapter, writeFile } = makeAdapter();

    renderHook(() =>
      useAutosaveOnSwitch({
        adapter,
        activePath: "a.md",
        content: "hello",
        delay: 500,
      })
    );

    await advance(500);

    expect(writeFile).toHaveBeenCalledWith("a.md", "hello");
  });

  it("debounce is reset on new edits within the window", async () => {
    const { adapter, writeFile } = makeAdapter();

    const { rerender } = renderHook(
      ({ content }: { content: string }) =>
        useAutosaveOnSwitch({
          adapter,
          activePath: "a.md",
          content,
          delay: 500,
        }),
      { initialProps: { content: "v1" } }
    );

    await advance(300);
    rerender({ content: "v2" });

    // 200ms after rerender — v1 would have flushed without reset; v2's window starts here.
    await advance(200);
    expect(writeFile).not.toHaveBeenCalled();

    // 300ms more (total 500 since rerender) → v2 flushes.
    await advance(300);

    expect(writeFile).toHaveBeenCalledTimes(1);
    expect(writeFile).toHaveBeenLastCalledWith("a.md", "v2");
  });

  it("flushes the previous file immediately on switch", async () => {
    const { adapter, writeFile } = makeAdapter();

    const { rerender } = renderHook(
      ({ activePath, content }: { activePath: string; content: string }) =>
        useAutosaveOnSwitch({ adapter, activePath, content, delay: 500 }),
      { initialProps: { activePath: "a.md", content: "alpha" } }
    );

    rerender({ activePath: "b.md", content: "alpha" });

    // Let microtasks resolve so the fire-and-forget writeNow promise settles.
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(writeFile).toHaveBeenCalledWith("a.md", "alpha");
  });

  it("does not flush when content hasn't changed since last write", async () => {
    const { adapter, writeFile } = makeAdapter();

    const { rerender } = renderHook(
      ({ content }: { content: string }) =>
        useAutosaveOnSwitch({
          adapter,
          activePath: "a.md",
          content,
          delay: 500,
        }),
      { initialProps: { content: "stable" } }
    );

    await advance(500);
    expect(writeFile).toHaveBeenCalledTimes(1);

    rerender({ content: "stable" });
    await advance(500);
    expect(writeFile).toHaveBeenCalledTimes(1);
  });

  it("flushes on visibility hidden", async () => {
    const { adapter, writeFile } = makeAdapter();

    renderHook(() =>
      useAutosaveOnSwitch({
        adapter,
        activePath: "a.md",
        content: "draft",
      })
    );

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(writeFile).toHaveBeenCalledWith("a.md", "draft");
  });

  it("does NOT flush on visibility regaining focus", async () => {
    const { adapter, writeFile } = makeAdapter();

    renderHook(() =>
      useAutosaveOnSwitch({
        adapter,
        activePath: "a.md",
        content: "draft",
      })
    );

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(writeFile).not.toHaveBeenCalled();
  });

  it("flushes pending edits on unmount", async () => {
    const { adapter, writeFile } = makeAdapter();

    const { unmount } = renderHook(() =>
      useAutosaveOnSwitch({
        adapter,
        activePath: "a.md",
        content: "draft",
        delay: 500,
      })
    );

    await act(async () => {
      unmount();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(writeFile).toHaveBeenCalledWith("a.md", "draft");
  });

  it("does not write the previous bundle's content under a newly-set path at unmount", async () => {
    // Cross-bundle navigation race: parent re-renders with a new activePath
    // while `content` still carries the previous bundle's text (the bundle
    // loader hasn't supplied the new file's text yet). If the hook treats
    // that pair as live state, the unmount-flush corrupts the new file
    // with the previous file's content.
    const { adapter, writeFile } = makeAdapter();

    const { rerender, unmount } = renderHook(
      ({ activePath, content }: { activePath: string; content: string }) =>
        useAutosaveOnSwitch({ adapter, activePath, content, delay: 500 }),
      { initialProps: { activePath: "a.md", content: "alpha" } }
    );

    // Establish a real edit on a.md so the switch effect has something to flush.
    rerender({ activePath: "a.md", content: "alpha-edited" });

    // Cross-bundle switch: activePath flips to b.md but content prop is
    // STILL a.md's text (bundle loader hasn't completed for b.md yet).
    rerender({ activePath: "b.md", content: "alpha-edited" });

    await act(async () => {
      // Let the switch-flush microtask settle.
      await Promise.resolve();
      await Promise.resolve();
    });

    // Switch-flush must have written a.md with the genuine prior pair.
    expect(writeFile).toHaveBeenCalledWith("a.md", "alpha-edited");

    // Unmount before the bundle loader supplies b.md's text.
    await act(async () => {
      unmount();
      await Promise.resolve();
      await Promise.resolve();
    });

    // CRITICAL: b.md must NOT receive a.md's text via the unmount-flush.
    expect(writeFile).not.toHaveBeenCalledWith("b.md", expect.any(String));
  });

  it("flushes the new path's content on unmount once the bundle loader catches up", async () => {
    // Companion to the cross-bundle race test: if the parent's bundle loader
    // DOES supply the new file's content before unmount, that legitimate
    // edit should still flush. Guards against an over-eager dirty gate.
    const { adapter, writeFile } = makeAdapter();

    const { rerender, unmount } = renderHook(
      ({ activePath, content }: { activePath: string; content: string }) =>
        useAutosaveOnSwitch({ adapter, activePath, content, delay: 500 }),
      { initialProps: { activePath: "a.md", content: "alpha" } }
    );

    // Switch to b.md with stale carryover content.
    rerender({ activePath: "b.md", content: "alpha" });
    // Bundle loader catches up — content is now b.md's actual text.
    rerender({ activePath: "b.md", content: "beta" });

    await act(async () => {
      unmount();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(writeFile).toHaveBeenCalledWith("b.md", "beta");
  });

  it("does nothing when enabled=false", async () => {
    const { adapter, writeFile } = makeAdapter();

    const { rerender } = renderHook(
      ({ activePath }: { activePath: string }) =>
        useAutosaveOnSwitch({
          adapter,
          activePath,
          content: "x",
          enabled: false,
          delay: 500,
        }),
      { initialProps: { activePath: "a.md" } }
    );

    await advance(500);
    rerender({ activePath: "b.md" });

    expect(writeFile).not.toHaveBeenCalled();
  });

  it("does nothing when activePath is null", async () => {
    const { adapter, writeFile } = makeAdapter();

    renderHook(() =>
      useAutosaveOnSwitch({
        adapter,
        activePath: null,
        content: "ignored",
        delay: 500,
      })
    );

    await advance(500);

    expect(writeFile).not.toHaveBeenCalled();
  });

  it("flush() callback writes immediately and clears pending timer", async () => {
    const { adapter, writeFile } = makeAdapter();

    const { result } = renderHook(() =>
      useAutosaveOnSwitch({
        adapter,
        activePath: "a.md",
        content: "manual",
        delay: 5000,
      })
    );

    await act(async () => {
      await result.current.flush();
    });

    expect(writeFile).toHaveBeenCalledWith("a.md", "manual");

    await advance(5000);
    expect(writeFile).toHaveBeenCalledTimes(1);
  });

  it("invokes onAfterWrite with path + content after a successful write", async () => {
    const { adapter } = makeAdapter();
    const onAfterWrite = vi.fn();

    renderHook(() =>
      useAutosaveOnSwitch({
        adapter,
        activePath: "a.md",
        content: "saved",
        delay: 500,
        onAfterWrite,
      })
    );

    await advance(500);

    expect(onAfterWrite).toHaveBeenCalledWith("a.md", "saved");
  });

  it("skips the write when onBeforeWrite returns false", async () => {
    const { adapter, writeFile } = makeAdapter();
    const onBeforeWrite = vi.fn(async () => false);

    renderHook(() =>
      useAutosaveOnSwitch({
        adapter,
        activePath: "a.md",
        content: "blocked",
        delay: 500,
        onBeforeWrite,
      })
    );

    await advance(500);

    expect(onBeforeWrite).toHaveBeenCalledWith("a.md", "blocked");
    expect(writeFile).not.toHaveBeenCalled();
  });

  it("retries the gated write on the next edit (lastWritten not updated when blocked)", async () => {
    const { adapter, writeFile } = makeAdapter();
    let allow = false;
    const onBeforeWrite = vi.fn(async () => allow);

    const { rerender } = renderHook(
      ({ content }: { content: string }) =>
        useAutosaveOnSwitch({
          adapter,
          activePath: "a.md",
          content,
          delay: 500,
          onBeforeWrite,
        }),
      { initialProps: { content: "v1" } }
    );

    await advance(500);
    expect(writeFile).not.toHaveBeenCalled();

    // User resolves the conflict; same content should retry on next edit.
    allow = true;
    rerender({ content: "v2" });
    await advance(500);

    expect(writeFile).toHaveBeenCalledWith("a.md", "v2");
  });

  it("proceeds when onBeforeWrite returns true", async () => {
    const { adapter, writeFile } = makeAdapter();
    const onBeforeWrite = vi.fn(async () => true);

    renderHook(() =>
      useAutosaveOnSwitch({
        adapter,
        activePath: "a.md",
        content: "ok",
        delay: 500,
        onBeforeWrite,
      })
    );

    await advance(500);

    expect(writeFile).toHaveBeenCalledWith("a.md", "ok");
  });

  it("routes onBeforeWrite errors through onError", async () => {
    const { adapter, writeFile } = makeAdapter();
    const onBeforeWrite = vi.fn(async () => {
      throw new Error("stat failed");
    });
    const onError = vi.fn();

    renderHook(() =>
      useAutosaveOnSwitch({
        adapter,
        activePath: "a.md",
        content: "x",
        delay: 500,
        onBeforeWrite,
        onError,
      })
    );

    await advance(500);

    expect(onError).toHaveBeenCalledWith("a.md", expect.any(Error));
    expect(writeFile).not.toHaveBeenCalled();
  });

  it("routes write errors through onError instead of throwing", async () => {
    const writeFile = vi.fn(async () => {
      throw new Error("disk full");
    });
    const adapter = { writeFile } as unknown as StorageAdapter;
    const onError = vi.fn();

    renderHook(() =>
      useAutosaveOnSwitch({
        adapter,
        activePath: "a.md",
        content: "fail",
        delay: 500,
        onError,
      })
    );

    await advance(500);

    expect(onError).toHaveBeenCalledWith("a.md", expect.any(Error));
  });

  // #110: orphaning .mdx as a new .md
  describe("#110 — extension fidelity", () => {
    it("autosaves to the .mdx path it is given, never a .md", async () => {
      const { adapter, writeFile } = makeAdapter();

      renderHook(() =>
        useAutosaveOnSwitch({
          adapter,
          activePath: "doc1.mdx",
          content: "kriolu body",
          delay: 500,
        })
      );

      await advance(500);

      expect(writeFile).toHaveBeenCalledWith("doc1.mdx", "kriolu body");
      expect(writeFile).not.toHaveBeenCalledWith(
        expect.stringMatching(/\.md$/),
        expect.anything()
      );
    });

    it("deferred reconcile (null → .mdx) writes only the .mdx, no orphan", async () => {
      // Mirrors the editor page's #110 fix: activeFilePath is `null` (inert)
      // until the bundle loads, then set to the real `.mdx` extension. The
      // hook must never write a `.md`, even transiently.
      const { adapter, writeFile } = makeAdapter();

      const { rerender } = renderHook(
        ({ activePath }: { activePath: string | null }) =>
          useAutosaveOnSwitch({
            adapter,
            activePath,
            content: "body",
            enabled: true,
            delay: 500,
          }),
        { initialProps: { activePath: null as string | null } }
      );

      // Reconcile resolves the real extension.
      rerender({ activePath: "doc1.mdx" });
      await advance(500);

      // User edit lands after reconcile.
      rerender({ activePath: "doc1.mdx" });
      await advance(500);

      expect(writeFile).not.toHaveBeenCalledWith("doc1.md", expect.anything());
      const paths = writeFile.mock.calls.map((c) => c[0]);
      expect(paths.every((p) => p === "doc1.mdx")).toBe(true);
    });

    it("warns (dev) when the write path disagrees with expectedExtension", async () => {
      const { adapter } = makeAdapter();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

      renderHook(() =>
        useAutosaveOnSwitch({
          adapter,
          activePath: "doc1.md",
          content: "body",
          delay: 500,
          expectedExtension: "mdx",
        })
      );

      await advance(500);

      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("possible orphan write")
      );
    });

    it("does not warn when the write path matches expectedExtension", async () => {
      const { adapter } = makeAdapter();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

      renderHook(() =>
        useAutosaveOnSwitch({
          adapter,
          activePath: "doc1.mdx",
          content: "body",
          delay: 500,
          expectedExtension: "mdx",
        })
      );

      await advance(500);

      expect(warn).not.toHaveBeenCalled();
    });
  });
});
