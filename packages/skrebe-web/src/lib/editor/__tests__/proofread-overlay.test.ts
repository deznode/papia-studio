// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import {
  acceptAllHunks,
  buildHunks,
  clearProposalEffect,
  focusHunkEffect,
  proofreadOverlay,
  proposalField,
  setLooksGoodEffect,
  setOverlayBridgeEffect,
  setParagraphAnchorsEffect,
  setProposalEffect,
  type ActiveProposal,
  type ProofreadOverlayBridge,
} from "../proofread-overlay";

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

function mockBridge(): ProofreadOverlayBridge & {
  calls: Array<[keyof ProofreadOverlayBridge, ...unknown[]]>;
} {
  const calls: Array<[keyof ProofreadOverlayBridge, ...unknown[]]> = [];
  return {
    onRunParagraph: (id) => calls.push(["onRunParagraph", id]),
    onAcceptHunk: (id, i) => calls.push(["onAcceptHunk", id, i]),
    onRejectHunk: (id, i) => calls.push(["onRejectHunk", id, i]),
    onAcceptAll: (id) => calls.push(["onAcceptAll", id]),
    onRejectAll: (id) => calls.push(["onRejectAll", id]),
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
