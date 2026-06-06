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
    const onBundleChange = vi.fn();
    const bundle = makeBundle();
    const { result } = renderHook(() =>
      useSkrebeController({
        bundle,
        onBundleChange,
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

    expect(onBundleChange).toHaveBeenCalledTimes(1);
    expect(onBundleChange.mock.calls[0]![0].target.text).toBe("edited");
  });

  it("latestRef: overlapping updateBundle calls in one tick both land (no clobber)", () => {
    const onBundleChange = vi.fn();
    const bundle = makeBundle({
      source: { text: "" },
      target: { text: "" },
    });
    const { result } = renderHook(() =>
      useSkrebeController({
        bundle,
        onBundleChange,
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

    expect(onBundleChange).toHaveBeenCalledTimes(2);
    const last = onBundleChange.mock.calls[1]![0] as DocumentBundle;
    // BOTH edits survive in the final emitted bundle.
    expect(last.source?.text).toBe("SOURCE");
    expect(last.target?.text).toBe("TARGET");
  });

  it("version actions compose on latestRef — a snapshot fired in the same tick as an edit does not clobber it (FR-002)", () => {
    const onBundleChange = vi.fn();
    const { result } = renderHook(() =>
      useSkrebeController({
        bundle: makeBundle({ target: { text: "orig" }, versions: [] }),
        onBundleChange,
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

    const last = onBundleChange.mock.calls.at(-1)![0] as DocumentBundle;
    expect(last.target?.text).toBe("EDITED"); // edit survived the snapshot
    expect(last.versions).toHaveLength(1);
    expect(last.versions[0]!.snapshot.target).toBe("EDITED"); // snapshot saw it
  });

  it("onReviewEvent appends to the review log via updateBundle", () => {
    const onBundleChange = vi.fn();
    const { result } = renderHook(() =>
      useSkrebeController({
        bundle: makeBundle(),
        onBundleChange,
        variant: "sotavento",
        features: { lint: true },
      })
    );

    act(() => {
      result.current.actions.onReviewEvent({ type: "created" });
    });

    const emitted = onBundleChange.mock.calls[0]![0] as DocumentBundle;
    expect(emitted.reviewLog).toHaveLength(1);
    expect(emitted.reviewLog[0]!.type).toBe("created");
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
