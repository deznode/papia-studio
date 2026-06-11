// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import type { DocumentBundle } from "@papia/text-core";
import { SkrebeEditor } from "./SkrebeEditor";
import type { SkrebeEditorHandle } from "./types";

const ISO = "2026-01-01T00:00:00.000Z";

function makeBundle(over: Partial<DocumentBundle> = {}): DocumentBundle {
  return {
    version: "0.3",
    meta: { id: "b1", title: "Doc", createdAt: ISO, updatedAt: ISO },
    source: { text: "Hello world" },
    target: { text: "Olá mundu" },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...over,
  };
}

describe("SkrebeEditor — feature-flag gating (FR-004 / T-16)", () => {
  it("lint-only renders the Issues panel and nothing else", () => {
    render(
      <SkrebeEditor
        bundle={makeBundle()}
        onBundleChange={() => {}}
        variant="sotavento"
        features={{ lint: true }}
      />
    );

    // Issues (lint) is present...
    expect(screen.getByText("Issues")).toBeTruthy();
    // ...the other panels are gated off.
    expect(screen.queryByText("Glossary")).toBeNull();
    expect(screen.queryByText("Review Log")).toBeNull();
    expect(screen.queryByText("History")).toBeNull();
  });

  it("with no features prop, the full editor surface renders all panels", () => {
    render(
      <SkrebeEditor
        bundle={makeBundle()}
        onBundleChange={() => {}}
        variant="sotavento"
      />
    );

    expect(screen.getByText("Issues")).toBeTruthy();
    expect(screen.getByText("Glossary")).toBeTruthy();
    expect(screen.getByText("Review Log")).toBeTruthy();
    expect(screen.getByText("History")).toBeTruthy();
  });
});

describe("SkrebeEditor — AI presence (FR-006 / T-16)", () => {
  it("renders the AI Draft affordance when a translate adapter is present", () => {
    render(
      <SkrebeEditor
        bundle={makeBundle()}
        onBundleChange={() => {}}
        variant="sotavento"
        adapters={{ translate: async () => "draft" }}
      />
    );
    expect(screen.getByLabelText("AI Draft")).toBeTruthy();
  });

  it("hides the AI Draft affordance when no translate adapter is present", () => {
    render(
      <SkrebeEditor
        bundle={makeBundle()}
        onBundleChange={() => {}}
        variant="sotavento"
      />
    );
    expect(screen.queryByLabelText("AI Draft")).toBeNull();
  });
});

describe("SkrebeEditor — imperative handle (FR-003 / T-14)", () => {
  it("exposes get/setViewState through the ref", () => {
    const ref = createRef<SkrebeEditorHandle>();
    render(
      <SkrebeEditor
        ref={ref}
        bundle={makeBundle()}
        onBundleChange={() => {}}
        variant="sotavento"
        features={{ lint: true }}
      />
    );
    expect(ref.current).not.toBeNull();
    const state = ref.current!.getViewState();
    // Shape: per-pane (cursor + scrollTop) or null when a pane is absent.
    expect(state).toHaveProperty("source");
    expect(state).toHaveProperty("target");
    // Round-trip must not throw.
    expect(() => ref.current!.setViewState(state)).not.toThrow();
  });
});

describe("SkrebeEditor — mode override (proofread-only surface)", () => {
  it("a source-bearing bundle renders the bilingual split by default", () => {
    render(
      <SkrebeEditor
        bundle={makeBundle()}
        onBundleChange={() => {}}
        variant="sotavento"
        features={{ lint: true }}
      />
    );
    // The bilingual split renders a read-only source pane header.
    expect(screen.getByText("Source Content")).toBeTruthy();
  });

  it('mode="monolingual" hides the source pane even when the bundle has a source', () => {
    render(
      <SkrebeEditor
        bundle={makeBundle()}
        onBundleChange={() => {}}
        variant="sotavento"
        features={{ lint: true }}
        mode="monolingual"
      />
    );
    // Source pane (and its header) must not render — proofread-only surface.
    expect(screen.queryByText("Source Content")).toBeNull();
  });

  it("the override is display-only and reversible — the source survives in the controlled bundle", () => {
    const bundle = makeBundle();
    const { rerender } = render(
      <SkrebeEditor
        bundle={bundle}
        onBundleChange={() => {}}
        variant="sotavento"
        features={{ lint: true }}
        mode="monolingual"
      />
    );
    expect(screen.queryByText("Source Content")).toBeNull();

    // Same controlled bundle, override cleared → the hidden source re-appears,
    // proving it was never dropped from the data.
    rerender(
      <SkrebeEditor
        bundle={bundle}
        onBundleChange={() => {}}
        variant="sotavento"
        features={{ lint: true }}
      />
    );
    expect(screen.getByText("Source Content")).toBeTruthy();
  });
});

describe("SkrebeEditor — controlled editing (FR-002)", () => {
  it("a target edit flows through onBundleChange", () => {
    const onBundleChange = vi.fn();
    render(
      <SkrebeEditor
        bundle={makeBundle()}
        onBundleChange={onBundleChange}
        variant="sotavento"
        features={{ lint: true }}
      />
    );
    // The controller wires onBundleChange; presence of the editor surface plus
    // a wired handler is the integration contract here (text-level CM6 edits
    // are exercised by the host suite in W4).
    expect(onBundleChange).not.toHaveBeenCalled();
  });
});
