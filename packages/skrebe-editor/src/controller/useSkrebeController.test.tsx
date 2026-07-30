// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type { DocumentBundle } from "@papia/text-core";
import { useSkrebeController, normalizeFeatures } from "./useSkrebeController";

const ISO = "2026-01-01T00:00:00.000Z";

function makeBundle(over: Partial<DocumentBundle> = {}): DocumentBundle {
  return {
    version: "0.3",
    meta: { id: "b1", title: "Doc", createdAt: ISO, updatedAt: ISO },
    target: { text: "Olá mundu" },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...over,
  };
}

/**
 * `onBundleChange` now accepts a plain bundle OR a `(prev) => next` updater
 * (mirrors `Dispatch<SetStateAction<T>>`). A bare `vi.fn()` that just records
 * arguments can't observe the composed result, so this fake host applies each
 * call against its own running state exactly like a real `useState` setter
 * would — the same composition `updateBundle` now depends on to avoid
 * clobbering a sibling same-tick mutation.
 */
function makeHost(initial: DocumentBundle) {
  let state = initial;
  const onBundleChange = vi.fn(
    (next: DocumentBundle | ((prev: DocumentBundle) => DocumentBundle)) => {
      state = typeof next === "function" ? next(state) : next;
    }
  );
  return {
    onBundleChange,
    get state() {
      return state;
    },
  };
}

describe("normalizeFeatures (FR-004)", () => {
  it("undefined features → full editor (ai requires an adapter)", () => {
    expect(normalizeFeatures(undefined, undefined)).toEqual({
      lint: true,
      glossary: true,
      segments: true,
      reviewLog: true,
      versionHistory: true,
      ai: false, // no adapter
    });
    expect(
      normalizeFeatures(undefined, { translate: async () => "x" }).ai
    ).toBe(true);
  });

  it("features={{ lint: true }} → lint only, everything else off (T-16)", () => {
    expect(normalizeFeatures({ lint: true }, undefined)).toEqual({
      lint: true,
      glossary: false,
      segments: false,
      reviewLog: false,
      versionHistory: false,
      ai: false,
    });
  });

  it("lint defaults true even when other flags are provided", () => {
    expect(normalizeFeatures({ glossary: true }, undefined).lint).toBe(true);
  });

  it("ai flag requires at least one adapter present (FR-006)", () => {
    expect(normalizeFeatures({ ai: true }, undefined).ai).toBe(false);
    expect(
      normalizeFeatures({ ai: true }, { suggest: async () => [] }).ai
    ).toBe(true);
  });
});

describe("useSkrebeController — controlled updateBundle (FR-002)", () => {
  it("updateBundle calls onBundleChange and never holds internal bundle state", () => {
    const bundle = makeBundle();
    const host = makeHost(bundle);
    const { result } = renderHook(() =>
      useSkrebeController({
        bundle,
        onBundleChange: host.onBundleChange,
        variant: "sotavento",
        features: { lint: true },
      })
    );

    act(() => {
      result.current.updateBundle((prev) => ({
        ...prev,
        target: { text: "edited" },
      }));
    });

    expect(host.onBundleChange).toHaveBeenCalledTimes(1);
    expect(host.state.target?.text).toBe("edited");
  });

  it("latestRef: overlapping updateBundle calls in one tick both land (no clobber)", () => {
    const bundle = makeBundle({
      source: { text: "" },
      target: { text: "" },
    });
    const host = makeHost(bundle);
    const { result } = renderHook(() =>
      useSkrebeController({
        bundle,
        onBundleChange: host.onBundleChange,
        variant: "sotavento",
        features: { lint: true },
      })
    );

    // Two mutations in the SAME tick — e.g. an AI translate that also writes a
    // review event. Without the latestRef guard the second call would read the
    // stale render-time bundle and clobber the first's source edit.
    act(() => {
      result.current.updateBundle((prev) => ({
        ...prev,
        source: { text: "SOURCE" },
      }));
      result.current.updateBundle((prev) => ({
        ...prev,
        target: { text: "TARGET" },
      }));
    });

    expect(host.onBundleChange).toHaveBeenCalledTimes(2);
    // BOTH edits survive in the final composed bundle.
    expect(host.state.source?.text).toBe("SOURCE");
    expect(host.state.target?.text).toBe("TARGET");
  });

  it("version actions compose on latestRef — a snapshot fired in the same tick as an edit does not clobber it (FR-002)", () => {
    const host = makeHost(
      makeBundle({ target: { text: "orig" }, versions: [] })
    );
    const { result } = renderHook(() =>
      useSkrebeController({
        bundle: host.state,
        onBundleChange: host.onBundleChange,
        variant: "sotavento",
        features: {},
      })
    );

    act(() => {
      result.current.updateBundle((prev) => ({
        ...prev,
        target: { text: "EDITED" },
      }));
      // Snapshot in the SAME tick — must snapshot the just-edited text, not the
      // stale render-time bundle, and must preserve the edit.
      result.current.versionHistory.createSnapshot("snap");
    });

    expect(host.state.target?.text).toBe("EDITED"); // edit survived the snapshot
    expect(host.state.versions).toHaveLength(1);
    expect(host.state.versions[0]!.snapshot.target).toBe("EDITED"); // snapshot saw it
  });

  it("onReviewEvent appends to the review log via updateBundle", () => {
    const host = makeHost(makeBundle());
    const { result } = renderHook(() =>
      useSkrebeController({
        bundle: host.state,
        onBundleChange: host.onBundleChange,
        variant: "sotavento",
        features: { lint: true },
      })
    );

    act(() => {
      result.current.actions.onReviewEvent({ type: "created" });
    });

    expect(host.state.reviewLog).toHaveLength(1);
    expect(host.state.reviewLog[0]!.type).toBe("created");
  });

  it("regression: a host-owned direct bundle write interleaved with onReviewEvent in the same tick does not clobber (the AI Draft bug)", () => {
    // Reproduces the actual production bug: a host mutates `bundle` directly
    // (bypassing `updateBundle` entirely — e.g. AI Draft's wholesale
    // `onTargetChange` write), then, synchronously in the same tick, the
    // controller's `onReviewEvent` fires. Before the fix, `updateBundle`
    // precomputed its result against a stale `latestRef` snapshot and handed
    // the host a plain value, which — because React (and this fake host)
    // apply queued updates in order, with a plain value replacing whatever a
    // preceding queued *updater* produced — silently discarded the host's
    // target write. The fix makes `updateBundle` hand the host a function of
    // its own real prev, so it composes instead of clobbering.
    const bundle = makeBundle({ target: { text: "" } });
    const host = makeHost(bundle);
    const { result } = renderHook(() =>
      useSkrebeController({
        bundle,
        onBundleChange: host.onBundleChange,
        variant: "sotavento",
        features: { lint: true },
      })
    );

    act(() => {
      // Host-owned direct write — NOT via result.current.updateBundle.
      host.onBundleChange((prev) => ({
        ...prev,
        target: { text: "Kumunidadi ta djunta." },
      }));
      // Controller-owned mutation, same tick, no await between them.
      result.current.actions.onReviewEvent({ type: "generated" });
    });

    expect(host.state.target?.text).toBe("Kumunidadi ta djunta.");
    expect(host.state.reviewLog).toHaveLength(1);
    expect(host.state.reviewLog[0]!.type).toBe("generated");
  });
});

describe("useSkrebeController — v0.1 mode guard", () => {
  let errSpy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    errSpy.mockRestore();
  });

  it("dev-errors when a v0.2 `store` prop is passed in v0.1", () => {
    renderHook(() =>
      useSkrebeController({
        bundle: makeBundle(),
        onBundleChange: vi.fn(),
        variant: "sotavento",
        store: {},
      })
    );
    expect(errSpy).toHaveBeenCalledWith(expect.stringContaining("v0.2"));
  });

  it("does not dev-error in the normal controlled case", () => {
    renderHook(() =>
      useSkrebeController({
        bundle: makeBundle(),
        onBundleChange: vi.fn(),
        variant: "sotavento",
      })
    );
    expect(errSpy).not.toHaveBeenCalled();
  });
});
