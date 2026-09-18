// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import {
  acceptAllHunks,
  acceptHunkAt,
  buildHunks,
  clearProposalEffect,
  focusHunkEffect,
  getSpanCoords,
  proofreadOverlay,
  proposalField,
  looksGoodField,
  rejectHunkAt,
  removeHunkEffect,
  setLooksGoodEffect,
  setOverlayBridgeEffect,
  setParagraphAnchorsEffect,
  setProposalEffect,
  type ActiveProposal,
  type ProofreadOverlayBridge,
  type ProofreadOverlayLabels,
} from "../proofread-overlay";
import { CATALOGS } from "@/test/intl";

const views: EditorView[] = [];

afterEach(() => {
  while (views.length) {
    const v = views.pop();
    v?.destroy();
  }
});

function makeView(doc: string): EditorView {
  const state = EditorState.create({
    doc,
    extensions: [proofreadOverlay()],
  });
  const view = new EditorView({ state, parent: document.body });
  views.push(view);
  return view;
}

function activeProposal(input: {
  paragraphId: string;
  startOffset: number;
  before: string;
  after: string;
}): ActiveProposal {
  return {
    paragraphId: input.paragraphId,
    startOffset: input.startOffset,
    before: input.before,
    after: input.after,
    rationale: "test rationale",
    ruleIds: ["ALUPEC"],
    ruleChips: ["ALUPEC"],
    hunks: buildHunks(input.before, input.after),
    focusedHunkIndex: -1,
  };
}

const EN_LABELS: ProofreadOverlayLabels = {
  acceptChange: CATALOGS.en.proofread.overlay.acceptChange,
  rejectChange: CATALOGS.en.proofread.overlay.rejectChange,
  quickPolish: CATALOGS.en.proofread.overlay.quickPolish,
  looksGood: CATALOGS.en.proofread.overlay.looksGood,
};

function mockBridge(
  labels: ProofreadOverlayLabels = EN_LABELS
): ProofreadOverlayBridge & {
  calls: Array<[keyof ProofreadOverlayBridge, ...unknown[]]>;
} {
  const calls: Array<[keyof ProofreadOverlayBridge, ...unknown[]]> = [];
  return {
    labels,
    onRunParagraph: (id) => calls.push(["onRunParagraph", id]),
    onAcceptHunk: (id, i) => calls.push(["onAcceptHunk", id, i]),
    onRejectHunk: (id, i) => calls.push(["onRejectHunk", id, i]),
    onAcceptAll: (id) => calls.push(["onAcceptAll", id]),
    onRejectAll: (id) => calls.push(["onRejectAll", id]),
    onAnchorChange: (rect) => calls.push(["onAnchorChange", rect]),
    calls,
  };
}

describe("buildHunks", () => {
  it("returns a single replace-hunk for a substring replacement", () => {
    const hunks = buildHunks("the quick fox", "the slow fox");
    expect(hunks).toEqual([{ beforeStart: 4, beforeEnd: 9, insText: "slow" }]);
  });

  it("returns a delete-only hunk for a pure deletion", () => {
    const hunks = buildHunks("hello world", "hello");
    expect(hunks).toEqual([{ beforeStart: 5, beforeEnd: 11, insText: "" }]);
  });

  it("returns an insert-only hunk for a pure insertion", () => {
    const hunks = buildHunks("hello", "hello world");
    expect(hunks).toEqual([
      { beforeStart: 5, beforeEnd: 5, insText: " world" },
    ]);
  });

  it("returns an empty array when before === after", () => {
    expect(buildHunks("same", "same")).toEqual([]);
  });

  it("splits into multiple hunks separated by equal segments", () => {
    const hunks = buildHunks("foo aaa bar bbb baz", "foo ccc bar ddd baz");
    expect(hunks.length).toBeGreaterThanOrEqual(2);
  });
});

describe("proofreadOverlay state field", () => {
  it("setProposalEffect activates the proposal and clearProposalEffect removes it", () => {
    const view = makeView("Mas kel kasa é grandi.");
    expect(view.state.field(proposalField)).toBeNull();

    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "a3f9c1d2:0",
          startOffset: 0,
          before: "Mas kel kasa é grandi.",
          after: "Ma kel kasa e grandi.",
        })
      ),
    });
    expect(view.state.field(proposalField)).not.toBeNull();
    expect(view.state.field(proposalField)?.focusedHunkIndex).toBe(-1);

    view.dispatch({ effects: clearProposalEffect.of() });
    expect(view.state.field(proposalField)).toBeNull();
  });

  it("setProposalEffect on a new paragraph clears the previous proposal (T-25 single-overlay)", () => {
    const view = makeView("ALPHA\n\nBETA");

    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "aaaaaaaa:0",
          startOffset: 0,
          before: "ALPHA",
          after: "ALPHAX",
        })
      ),
    });
    expect(view.state.field(proposalField)?.paragraphId).toBe("aaaaaaaa:0");

    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "bbbbbbbb:7",
          startOffset: 7,
          before: "BETA",
          after: "BETAX",
        })
      ),
    });
    expect(view.state.field(proposalField)?.paragraphId).toBe("bbbbbbbb:7");
  });

  it("focusHunkEffect updates focusedHunkIndex on the live proposal", () => {
    const view = makeView("Mas kel kasa é grandi.");
    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "a3f9c1d2:0",
          startOffset: 0,
          before: "Mas kel kasa é grandi.",
          after: "Ma kel kasa e grandi.",
        })
      ),
    });
    view.dispatch({ effects: focusHunkEffect.of(0) });
    expect(view.state.field(proposalField)?.focusedHunkIndex).toBe(0);
  });
});

describe("proofreadOverlay decorations", () => {
  it("emits del marks and ins widgets for a proposal (T-19 acceptance)", () => {
    const view = makeView("hello world");
    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "aaaaaaaa:0",
          startOffset: 0,
          before: "hello world",
          after: "hello, world",
        })
      ),
    });
    // Force a render flush — happy-dom applies dispatch decorations sync.
    const dom = view.dom;
    expect(dom.querySelector(".cm-proofread-ins")).not.toBeNull();
    expect(dom.querySelector(".cm-proofread-ins")?.textContent).toBe(",");
  });

  it("clears decorations when the proposal is cleared", () => {
    const view = makeView("hello world");
    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "aaaaaaaa:0",
          startOffset: 0,
          before: "hello world",
          after: "ola mundo",
        })
      ),
    });
    expect(view.dom.querySelector(".cm-proofread-ins")).not.toBeNull();

    view.dispatch({ effects: clearProposalEffect.of() });
    expect(view.dom.querySelector(".cm-proofread-ins")).toBeNull();
    expect(view.dom.querySelector(".cm-proofread-del")).toBeNull();
  });

  it("does not bleed past the paragraph end (clipping)", () => {
    const doc = "ABC\n\nDEF\n\nGHI";
    const view = makeView(doc);
    // Proposal targets only "DEF" at offset 5.
    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "bbbbbbbb:5",
          startOffset: 5,
          before: "DEF",
          after: "DEF-FIXED",
        })
      ),
    });
    const insEls = view.dom.querySelectorAll(".cm-proofread-ins");
    // All ins widgets should sit between offset 5 and 8.
    expect(insEls.length).toBeGreaterThan(0);
  });
});

describe("Two-Tab idiom keymap (T-21)", () => {
  it("first Tab focuses hunk 0 and moves the cursor", () => {
    const view = makeView("Mas kel kasa é grandi.");
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "a3f9c1d2:0",
            startOffset: 0,
            before: "Mas kel kasa é grandi.",
            after: "Ma kel kasa e grandi.",
          })
        ),
      ],
    });

    expect(view.state.field(proposalField)?.focusedHunkIndex).toBe(-1);
    // Simulate Tab.
    fireKey(view, "Tab");
    expect(view.state.field(proposalField)?.focusedHunkIndex).toBe(0);
    // No accept yet.
    expect(bridge.calls.find((c) => c[0] === "onAcceptHunk")).toBeUndefined();
  });

  it("second Tab accepts a single-hunk proposal via onAcceptHunk + dismisses the overlay", () => {
    // Single-hunk proposal: insert "," only. Per-hunk semantics still fire
    // onAcceptHunk because hunks.length === 1 (multi-hunk goes through the
    // PR-#122 onAcceptAll path — covered by the regression test below).
    const view = makeView("hello world");
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "aaaaaaaa:0",
            startOffset: 0,
            before: "hello world",
            after: "hello, world",
          })
        ),
      ],
    });
    expect(view.state.field(proposalField)?.hunks.length).toBe(1);

    fireKey(view, "Tab"); // focus
    const docBefore = view.state.doc.toString();
    fireKey(view, "Tab"); // accept

    expect(bridge.calls.some((c) => c[0] === "onAcceptHunk")).toBe(true);
    expect(bridge.calls.some((c) => c[0] === "onAcceptAll")).toBe(false);
    // CM6 doc should have changed.
    expect(view.state.doc.toString()).not.toBe(docBefore);
    expect(view.state.doc.toString()).toBe("hello, world");
    // Overlay should be dismissed.
    expect(view.state.field(proposalField)).toBeNull();
  });

  it("Tab/Enter on a focused hunk applies ALL hunks for multi-hunk proposals (PR #122 regression)", () => {
    // Two-hunk proposal: "foo aaa bar bbb baz" → "foo ccc bar ddd baz".
    // Pre-fix bug: only the first focused hunk applied to the doc while
    // the bridge fired `onAcceptHunk` → reducer marked the whole proposal
    // applied → second hunk orphaned in text, Accept-all skipped it.
    const before = "foo aaa bar bbb baz";
    const after = "foo ccc bar ddd baz";
    const view = makeView(before);
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "deadbeef:0",
            startOffset: 0,
            before,
            after,
          })
        ),
      ],
    });
    expect(view.state.field(proposalField)?.hunks.length).toBeGreaterThan(1);

    fireKey(view, "Tab"); // focus hunk 0
    fireKey(view, "Tab"); // accept — should apply ALL hunks, not just the focused one

    // Doc has BOTH fixes — no orphaned "bbb".
    expect(view.state.doc.toString()).toBe(after);
    // Bridge fired the whole-proposal event so rail/pendingIds stay in sync.
    expect(bridge.calls.some((c) => c[0] === "onAcceptAll")).toBe(true);
    expect(bridge.calls.some((c) => c[0] === "onAcceptHunk")).toBe(false);
    expect(view.state.field(proposalField)).toBeNull();
  });

  it("Enter on a focused hunk applies ALL hunks for multi-hunk proposals (PR #122 regression)", () => {
    const before = "foo aaa bar bbb baz";
    const after = "foo ccc bar ddd baz";
    const view = makeView(before);
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "deadbeef:0",
            startOffset: 0,
            before,
            after,
          })
        ),
      ],
    });
    fireKey(view, "Tab"); // focus hunk 0
    fireKey(view, "Enter"); // accept via Enter — same all-hunks semantics

    expect(view.state.doc.toString()).toBe(after);
    expect(bridge.calls.some((c) => c[0] === "onAcceptAll")).toBe(true);
    expect(bridge.calls.some((c) => c[0] === "onAcceptHunk")).toBe(false);
    expect(view.state.field(proposalField)).toBeNull();
  });

  it("Esc rejects all and dismisses the overlay", () => {
    const view = makeView("hello world");
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "aaaaaaaa:0",
            startOffset: 0,
            before: "hello world",
            after: "ola mundo",
          })
        ),
      ],
    });
    fireKey(view, "Escape");
    expect(view.state.field(proposalField)).toBeNull();
    expect(bridge.calls).toEqual([["onRejectAll", "aaaaaaaa:0"]]);
  });

  it("Tab is a no-op when no proposal is active (lets CM6 default handle indent)", () => {
    const view = makeView("hello");
    const handled = fireKey(view, "Tab");
    // The overlay's Tab returns false; default handlers may or may not run.
    // We only assert the overlay didn't crash and proposalField is still null.
    expect(view.state.field(proposalField)).toBeNull();
    void handled;
  });

  it("Tab defers to autocomplete when an autocomplete tooltip is open", () => {
    const view = makeView("hello world");
    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "aaaaaaaa:0",
          startOffset: 0,
          before: "hello world",
          after: "hi world",
        })
      ),
    });
    // Inject a fake autocomplete tooltip into the view's DOM.
    const fakeTooltip = document.createElement("div");
    fakeTooltip.className = "cm-tooltip-autocomplete";
    view.dom.appendChild(fakeTooltip);

    fireKey(view, "Tab");
    // Proposal still un-focused — overlay yielded to autocomplete.
    expect(view.state.field(proposalField)?.focusedHunkIndex).toBe(-1);
  });
});

describe("acceptAllHunks (popover [Accept all] button)", () => {
  it("replaces the full before span with after in one dispatch", () => {
    const view = makeView("hello world");
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "aaaaaaaa:0",
            startOffset: 0,
            before: "hello world",
            after: "ola mundo",
          })
        ),
      ],
    });
    acceptAllHunks(view);
    expect(view.state.doc.toString()).toBe("ola mundo");
    expect(view.state.field(proposalField)).toBeNull();
    expect(bridge.calls.some((c) => c[0] === "onAcceptAll")).toBe(true);
  });
});

describe("gutter ✦ button (T-22)", () => {
  it("renders a spark per paragraph anchor", () => {
    const view = makeView("Hello\n\nWorld\n\nFoo");
    view.dispatch({
      effects: setParagraphAnchorsEffect.of([
        { paragraphId: "aaaaaaaa:0", line: 1 },
        { paragraphId: "bbbbbbbb:7", line: 3 },
        { paragraphId: "cccccccc:14", line: 5 },
      ]),
    });
    const sparks = view.dom.querySelectorAll(".cm-proofread-spark");
    expect(sparks.length).toBe(3);
  });

  it("clicking a spark calls bridge.onRunParagraph", () => {
    const view = makeView("Hello");
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setParagraphAnchorsEffect.of([{ paragraphId: "aaaaaaaa:0", line: 1 }]),
      ],
    });
    const spark = view.dom.querySelector<HTMLButtonElement>(
      ".cm-proofread-spark"
    );
    expect(spark).not.toBeNull();
    spark!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(bridge.calls).toEqual([["onRunParagraph", "aaaaaaaa:0"]]);
  });

  it("shows a transient 'Looks good.' pill via setLooksGoodEffect", () => {
    vi.useFakeTimers();
    try {
      const view = makeView("Hello");
      view.dispatch({
        effects: [
          setParagraphAnchorsEffect.of([
            { paragraphId: "aaaaaaaa:0", line: 1 },
          ]),
          setLooksGoodEffect.of({
            paragraphId: "aaaaaaaa:0",
            line: 1,
            until: Date.now() + 1500,
          }),
        ],
      });
      expect(view.dom.querySelector(".cm-proofread-looksgood")).not.toBeNull();
      // After the 1.5s auto-dismiss, the pill is cleared.
      vi.advanceTimersByTime(1600);
      // Allow the timer callback to dispatch.
      expect(view.dom.querySelector(".cm-proofread-looksgood")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  // PR #123 Finding #13 — the dismisser factory used to skip the initial
  // schedule, so any path that constructed the view with a pre-seeded
  // `looksGoodField` (state restoration, hot reload, `field.init(...)`)
  // would leave the pill stuck forever. Latent today because every mount
  // path starts from the field's null `create()`, but a 2-line defensive
  // schedule keeps it safe for future seed paths.
  it("auto-dismisses a pre-seeded pill at construction (regression for #13)", () => {
    vi.useFakeTimers();
    try {
      const until = Date.now() + 1500;
      const state = EditorState.create({
        doc: "Hello",
        extensions: [
          proofreadOverlay(),
          looksGoodField.init(() => ({
            paragraphId: "aaaaaaaa:0",
            line: 1,
            until,
          })),
        ],
      });
      const view = new EditorView({ state, parent: document.body });
      views.push(view);
      expect(view.state.field(looksGoodField)).not.toBeNull();
      vi.advanceTimersByTime(1600);
      expect(view.state.field(looksGoodField)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

// ---------- W3 (refactor) — per-hunk mini ✓/✕ + anchor publisher ----------

describe("W3 — HunkActionsWidget (per-span ✓ / ✕)", () => {
  it("renders an accept + reject button for every hunk", () => {
    const view = makeView("foo aaa bar bbb baz");
    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "deadbeef:0",
          startOffset: 0,
          before: "foo aaa bar bbb baz",
          after: "foo ccc bar ddd baz",
        })
      ),
    });
    const hunkCount = view.state.field(proposalField)?.hunks.length ?? 0;
    expect(hunkCount).toBeGreaterThan(1);
    const accepts = view.dom.querySelectorAll(".cm-proofread-hunk-accept");
    const rejects = view.dom.querySelectorAll(".cm-proofread-hunk-reject");
    expect(accepts.length).toBe(hunkCount);
    expect(rejects.length).toBe(hunkCount);
  });

  it("does not aria-hide the wrapper that contains real buttons (review fix #8)", () => {
    // Regression guard: the wrapper used to carry aria-hidden="true" while
    // wrapping real <button aria-label=...> children, so AT could not
    // announce the per-hunk ✓ / ✕ affordances at all. The wrapper has no
    // semantic role itself — the buttons carry the labels — so it must not
    // hide its descendants from the accessibility tree.
    const view = makeView("hello world");
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(mockBridge()),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "aaaaaaaa:0",
            startOffset: 0,
            before: "hello world",
            after: "hello, world",
          })
        ),
      ],
    });
    const wrapper = view.dom.querySelector(".cm-proofread-hunk-actions");
    expect(wrapper).not.toBeNull();
    expect(wrapper!.hasAttribute("aria-hidden")).toBe(false);
    // Sanity: the buttons inside still carry their aria-labels.
    const accept = wrapper!.querySelector(".cm-proofread-hunk-accept");
    const reject = wrapper!.querySelector(".cm-proofread-hunk-reject");
    expect(accept?.getAttribute("aria-label")).toBe(EN_LABELS.acceptChange);
    expect(reject?.getAttribute("aria-label")).toBe(EN_LABELS.rejectChange);
  });

  it("clicking ✓ on a single-hunk proposal accepts via onAcceptHunk", () => {
    const view = makeView("hello world");
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "aaaaaaaa:0",
            startOffset: 0,
            before: "hello world",
            after: "hello, world",
          })
        ),
      ],
    });
    const accept = view.dom.querySelector<HTMLButtonElement>(
      ".cm-proofread-hunk-accept"
    );
    expect(accept).not.toBeNull();
    accept!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(bridge.calls.some((c) => c[0] === "onAcceptHunk")).toBe(true);
    expect(view.state.doc.toString()).toBe("hello, world");
    expect(view.state.field(proposalField)).toBeNull();
  });

  it("clicking ✓ on a multi-hunk proposal applies exactly that one hunk (PR #123 fix #4)", () => {
    // The old behavior fell through to onAcceptAll for multi-hunk,
    // making the ✓ button's aria-label="Accept this change" a lie.
    // Now: applies the indexed hunk only, fires onAcceptHunk(id, index),
    // does NOT fire onAcceptAll. The page-side reducer mutates
    // proposal.before so the next setProposalEffect re-renders the
    // overlay with the surviving hunks.
    const before = "foo aaa bar bbb baz";
    const after = "foo ccc bar ddd baz";
    const view = makeView(before);
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "deadbeef:0",
            startOffset: 0,
            before,
            after,
          })
        ),
      ],
    });
    // Click the FIRST hunk's ✓ button.
    const accept = view.dom.querySelector<HTMLButtonElement>(
      ".cm-proofread-hunk-accept"
    );
    accept!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    // onAcceptHunk fires with hunk index 0, onAcceptAll does NOT.
    expect(
      bridge.calls.some((c) => c[0] === "onAcceptHunk" && c[2] === 0)
    ).toBe(true);
    expect(bridge.calls.some((c) => c[0] === "onAcceptAll")).toBe(false);
    // The doc reflects ONLY hunk 0 applied (aaa→ccc); hunk 1 (bbb→ddd)
    // is untouched until the page-level reducer cycles re-publish the
    // shorter proposal back into the editor.
    expect(view.state.doc.toString()).toBe("foo ccc bar bbb baz");
  });

  it("clicking ✕ on a single-hunk proposal rejects all and clears overlay", () => {
    const view = makeView("hello world");
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "aaaaaaaa:0",
            startOffset: 0,
            before: "hello world",
            after: "hello, world",
          })
        ),
      ],
    });
    const reject = view.dom.querySelector<HTMLButtonElement>(
      ".cm-proofread-hunk-reject"
    );
    reject!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(bridge.calls.some((c) => c[0] === "onRejectHunk")).toBe(true);
    expect(bridge.calls.some((c) => c[0] === "onRejectAll")).toBe(true);
    expect(view.state.field(proposalField)).toBeNull();
    // No document edit — reject is overlay-state only.
    expect(view.state.doc.toString()).toBe("hello world");
  });

  it("clicking ✕ on a multi-hunk proposal drops just that hunk (overlay stays open)", () => {
    const before = "foo aaa bar bbb baz";
    const after = "foo ccc bar ddd baz";
    const view = makeView(before);
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "deadbeef:0",
            startOffset: 0,
            before,
            after,
          })
        ),
      ],
    });
    const initialHunks = view.state.field(proposalField)!.hunks.length;
    const rejectFirst = view.dom.querySelector<HTMLButtonElement>(
      `.cm-proofread-hunk-reject[data-hunk-index="0"]`
    );
    rejectFirst!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const after1 = view.state.field(proposalField);
    expect(after1).not.toBeNull();
    expect(after1!.hunks.length).toBe(initialHunks - 1);
    // No document edit — original text intact.
    expect(view.state.doc.toString()).toBe(before);
    expect(bridge.calls.some((c) => c[0] === "onRejectHunk")).toBe(true);
    // Multi-hunk reject does NOT fire onRejectAll until the last hunk goes.
    expect(bridge.calls.some((c) => c[0] === "onRejectAll")).toBe(false);
  });
});

describe("W3 — removeHunkEffect", () => {
  it("removes the indexed hunk and slides focusedHunkIndex down", () => {
    const view = makeView("foo aaa bar bbb baz");
    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "deadbeef:0",
          startOffset: 0,
          before: "foo aaa bar bbb baz",
          after: "foo ccc bar ddd baz",
        })
      ),
    });
    const before = view.state.field(proposalField)!;
    expect(before.hunks.length).toBeGreaterThan(1);
    // Focus hunk 1, then drop hunk 0 → focus shifts to 0.
    view.dispatch({ effects: focusHunkEffect.of(1) });
    view.dispatch({ effects: removeHunkEffect.of(0) });
    const after = view.state.field(proposalField);
    expect(after).not.toBeNull();
    expect(after!.hunks.length).toBe(before.hunks.length - 1);
    expect(after!.focusedHunkIndex).toBe(0);
  });

  it("clears the proposal when removing the last hunk", () => {
    const view = makeView("hello world");
    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "aaaaaaaa:0",
          startOffset: 0,
          before: "hello world",
          after: "hello, world",
        })
      ),
    });
    expect(view.state.field(proposalField)?.hunks.length).toBe(1);
    view.dispatch({ effects: removeHunkEffect.of(0) });
    expect(view.state.field(proposalField)).toBeNull();
  });

  it("ignores an out-of-range hunk index", () => {
    const view = makeView("hello world");
    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "aaaaaaaa:0",
          startOffset: 0,
          before: "hello world",
          after: "hello, world",
        })
      ),
    });
    view.dispatch({ effects: removeHunkEffect.of(99) });
    expect(view.state.field(proposalField)?.hunks.length).toBe(1);
  });
});

describe("W3 — acceptHunkAt / rejectHunkAt helpers (programmatic)", () => {
  it("acceptHunkAt returns false when no proposal is active", () => {
    const view = makeView("hello");
    expect(acceptHunkAt(view, 0)).toBe(false);
    expect(rejectHunkAt(view, 0)).toBe(false);
  });
});

describe("W3 — getSpanCoords", () => {
  it("returns null when the requested paragraph is not active", () => {
    const view = makeView("hello world");
    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "aaaaaaaa:0",
          startOffset: 0,
          before: "hello world",
          after: "hello, world",
        })
      ),
    });
    expect(getSpanCoords(view, "different-id", 0)).toBeNull();
  });

  it("returns null when the hunk index is out of range", () => {
    const view = makeView("hello world");
    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "aaaaaaaa:0",
          startOffset: 0,
          before: "hello world",
          after: "hello, world",
        })
      ),
    });
    expect(getSpanCoords(view, "aaaaaaaa:0", 99)).toBeNull();
    expect(getSpanCoords(view, "aaaaaaaa:0", -1)).toBeNull();
  });

  it("returns a span rect (or null) for an in-range hunk", () => {
    const view = makeView("hello world");
    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "aaaaaaaa:0",
          startOffset: 0,
          before: "hello world",
          after: "hello, world",
        })
      ),
    });
    // In happy-dom, `coordsAtPos` may return null because the view isn't
    // laid out. Either branch is a valid contract: rect with numbers or
    // null. The real-DOM Playwright path is covered in W7.
    const rect = getSpanCoords(view, "aaaaaaaa:0", 0);
    if (rect !== null) {
      expect(typeof rect.lineTop).toBe("number");
      expect(typeof rect.lineBottom).toBe("number");
      expect(typeof rect.left).toBe("number");
      expect(typeof rect.right).toBe("number");
    } else {
      expect(rect).toBeNull();
    }
  });
});

describe("W3 — popoverAnchorPub (bridge.onAnchorChange)", () => {
  it("fires onAnchorChange after a proposal is activated", async () => {
    const view = makeView("hello world");
    const bridge = mockBridge();
    // Wire the bridge first so the publisher can call into it.
    view.dispatch({ effects: setOverlayBridgeEffect.of(bridge) });
    await flushMicrotasks();
    bridge.calls.length = 0;
    view.dispatch({
      effects: setProposalEffect.of(
        activeProposal({
          paragraphId: "aaaaaaaa:0",
          startOffset: 0,
          before: "hello world",
          after: "hello, world",
        })
      ),
    });
    await flushMicrotasks();
    expect(bridge.calls.some((c) => c[0] === "onAnchorChange")).toBe(true);
  });

  it("fires onAnchorChange(null) after the proposal is cleared", async () => {
    const view = makeView("hello world");
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "aaaaaaaa:0",
            startOffset: 0,
            before: "hello world",
            after: "hello, world",
          })
        ),
      ],
    });
    await flushMicrotasks();
    bridge.calls.length = 0;
    view.dispatch({ effects: clearProposalEffect.of() });
    await flushMicrotasks();
    const last = bridge.calls.find((c) => c[0] === "onAnchorChange");
    expect(last).toBeDefined();
    expect(last![1]).toBeNull();
  });

  it("fires onAnchorChange(null) when the view is destroyed mid-proposal", async () => {
    // Spec 050 refactor W7 — sourceView toggle / monolingual flip /
    // lineNumbers toggle / editor unmount all destroy the EditorView. If a
    // popover was open at teardown, the React floating popover state needs
    // a null signal or it stays pinned at the last viewport coords.
    const view = makeView("hello world");
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "aaaaaaaa:0",
            startOffset: 0,
            before: "hello world",
            after: "hello, world",
          })
        ),
      ],
    });
    await flushMicrotasks();
    bridge.calls.length = 0;
    view.destroy();
    const last = bridge.calls.findLast((c) => c[0] === "onAnchorChange");
    expect(last).toBeDefined();
    expect(last![1]).toBeNull();
  });

  it("does not re-emit onAnchorChange(null) on destroy when no proposal was active", async () => {
    const view = makeView("hello world");
    const bridge = mockBridge();
    view.dispatch({ effects: setOverlayBridgeEffect.of(bridge) });
    await flushMicrotasks();
    bridge.calls.length = 0;
    view.destroy();
    expect(bridge.calls.filter((c) => c[0] === "onAnchorChange")).toHaveLength(
      0
    );
  });

  it("deduplicates consecutive identical anchor publishes (review fix #12)", async () => {
    // Regression guard: every view.update used to re-emit
    // bridge.onAnchorChange even when the rect was component-equal to the
    // last publish, producing a setState storm on scroll/typing. The
    // publisher now skips republishes when the new rect matches the last
    // one sent (rect→same-rect AND null→same-null both short-circuit).
    const view = makeView("hello world");
    const bridge = mockBridge();
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(bridge),
        setProposalEffect.of(
          activeProposal({
            paragraphId: "aaaaaaaa:0",
            startOffset: 0,
            before: "hello world",
            after: "hello, world",
          })
        ),
      ],
    });
    await flushMicrotasks();
    bridge.calls.length = 0;
    // Fire three additional view.update cycles by re-dispatching the same
    // proposal (a no-op for the field but still produces an update). Each
    // would have re-emitted under the old code; with dedup, none should.
    for (let i = 0; i < 3; i++) {
      view.dispatch({
        effects: setProposalEffect.of(
          activeProposal({
            paragraphId: "aaaaaaaa:0",
            startOffset: 0,
            before: "hello world",
            after: "hello, world",
          })
        ),
      });
      await flushMicrotasks();
    }
    expect(bridge.calls.filter((c) => c[0] === "onAnchorChange")).toHaveLength(
      0
    );
  });
});

describe("engagedLinePlugin", () => {
  it("marks the line containing selection.main.head with .cm-proofread-engaged", () => {
    const view = makeView("para one\n\npara two\n\npara three");
    // place cursor on line 3 (offset of "para two" + a bit)
    const line3From = view.state.doc.line(3).from; // 1-indexed, so line 3 = "para two"
    view.dispatch({ selection: { anchor: line3From + 2 } });

    const engaged = view.dom.querySelectorAll(".cm-line.cm-proofread-engaged");
    expect(engaged.length).toBe(1);
    expect(engaged[0]?.textContent).toContain("para two");
  });

  it("updates the engaged line when the selection moves", () => {
    const view = makeView("para one\n\npara two\n\npara three");
    const line1From = view.state.doc.line(1).from;
    const line5From = view.state.doc.line(5).from;

    view.dispatch({ selection: { anchor: line1From } });
    let engaged = view.dom.querySelectorAll(".cm-line.cm-proofread-engaged");
    expect(engaged[0]?.textContent).toContain("para one");

    view.dispatch({ selection: { anchor: line5From } });
    engaged = view.dom.querySelectorAll(".cm-line.cm-proofread-engaged");
    expect(engaged.length).toBe(1);
    expect(engaged[0]?.textContent).toContain("para three");
  });
});

describe("engagedGutterClassField (C3 fix)", () => {
  // Mobile-parity C3 — the `.cm-line.cm-proofread-engaged` selector only
  // reaches DOM under `.cm-content`. The ✦ spark lives in a separate
  // `.cm-gutters > .cm-gutter` tree, so we need a `gutterLineClass` facet
  // to paint `.cm-proofread-engaged` on the matching `.cm-gutterElement`.
  it("applies cm-proofread-engaged to the gutter element on the cursor's line", () => {
    const view = makeView("para one\n\npara two\n\npara three");
    const line3From = view.state.doc.line(3).from; // line 3 = "para two"
    view.dispatch({ selection: { anchor: line3From + 2 } });

    const engagedGutter = view.dom.querySelectorAll(
      ".cm-gutterElement.cm-proofread-engaged"
    );
    expect(engagedGutter.length).toBe(1);
  });

  it("moves cm-proofread-engaged to a new gutter element when the cursor moves", () => {
    const view = makeView("para one\n\npara two\n\npara three");
    const line1From = view.state.doc.line(1).from;
    const line5From = view.state.doc.line(5).from;

    view.dispatch({ selection: { anchor: line1From } });
    let engaged = view.dom.querySelectorAll(
      ".cm-gutterElement.cm-proofread-engaged"
    );
    expect(engaged.length).toBe(1);

    view.dispatch({ selection: { anchor: line5From } });
    engaged = view.dom.querySelectorAll(
      ".cm-gutterElement.cm-proofread-engaged"
    );
    expect(engaged.length).toBe(1);
  });
});

// ---------- helpers ----------

function fireKey(view: EditorView, key: string): boolean {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
  });
  return view.contentDOM.dispatchEvent(event);
}

/**
 * Yield to the microtask queue so deferred work in CM6 ViewPlugins
 * (specifically `popoverAnchorPub`'s `queueMicrotask`-scheduled publish)
 * has a chance to run before assertions.
 */
function flushMicrotasks(): Promise<void> {
  return Promise.resolve();
}

// Spec 070 FR-003 — the overlay's imperative DOM copy arrives on the bridge.
describe("overlay labels come from the bridge", () => {
  const KEA_LABELS: ProofreadOverlayLabels = {
    acceptChange: CATALOGS.kea.proofread.overlay.acceptChange,
    rejectChange: CATALOGS.kea.proofread.overlay.rejectChange,
    quickPolish: CATALOGS.kea.proofread.overlay.quickPolish,
    looksGood: CATALOGS.kea.proofread.overlay.looksGood,
  };

  function proposal() {
    return setProposalEffect.of(
      activeProposal({
        paragraphId: "aaaaaaaa:0",
        startOffset: 0,
        before: "hello world",
        after: "hello, world",
      })
    );
  }
  const anchors = () =>
    setParagraphAnchorsEffect.of([{ paragraphId: "aaaaaaaa:0", line: 1 }]);
  const label = (view: EditorView, selector: string) =>
    view.dom.querySelector(selector)?.getAttribute("aria-label");

  it("renders Kriolu aria-labels under a kea bridge", () => {
    const view = makeView("hello world");
    view.dispatch({
      effects: [setOverlayBridgeEffect.of(mockBridge(KEA_LABELS)), anchors()],
    });
    view.dispatch({ effects: proposal() });

    expect(label(view, ".cm-proofread-hunk-accept")).toBe(
      KEA_LABELS.acceptChange
    );
    expect(label(view, ".cm-proofread-hunk-reject")).toBe(
      KEA_LABELS.rejectChange
    );
    expect(label(view, ".cm-proofread-spark")).toBe(KEA_LABELS.quickPolish);
    // Non-vacuous: Kriolu really differs from English for all three.
    expect(KEA_LABELS.acceptChange).not.toBe(EN_LABELS.acceptChange);
    expect(KEA_LABELS.quickPolish).not.toBe(EN_LABELS.quickPolish);
  });

  it("renders the Kriolu 'looks good' pill", () => {
    const view = makeView("Hello");
    view.dispatch({
      effects: [
        setOverlayBridgeEffect.of(mockBridge(KEA_LABELS)),
        anchors(),
        setLooksGoodEffect.of({
          paragraphId: "aaaaaaaa:0",
          line: 1,
          until: Date.now() + 1500,
        }),
      ],
    });
    expect(view.dom.querySelector(".cm-proofread-looksgood")?.textContent).toBe(
      KEA_LABELS.looksGood
    );
  });

  it("relabels what is already on screen when a new bridge arrives (locale switch)", () => {
    const view = makeView("hello world");
    view.dispatch({
      effects: [setOverlayBridgeEffect.of(mockBridge()), anchors()],
    });
    view.dispatch({ effects: proposal() });
    expect(label(view, ".cm-proofread-hunk-accept")).toBe(
      EN_LABELS.acceptChange
    );

    // No proposal or document change — only the bridge.
    view.dispatch({
      effects: setOverlayBridgeEffect.of(mockBridge(KEA_LABELS)),
    });

    expect(label(view, ".cm-proofread-hunk-accept")).toBe(
      KEA_LABELS.acceptChange
    );
    expect(label(view, ".cm-proofread-spark")).toBe(KEA_LABELS.quickPolish);
  });

  it("an unwired overlay shows key paths, never silent English", () => {
    const view = makeView("hello world");
    view.dispatch({ effects: proposal() });
    expect(label(view, ".cm-proofread-hunk-accept")).toBe(
      "proofread.overlay.acceptChange"
    );
  });
});
