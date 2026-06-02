// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import {
  StaleProposalError,
  applyProposalInEditor,
  parseStartOffset,
} from "../proofread-apply";
import type { ProofreadProposal } from "@/lib/proofread/types";

const views: EditorView[] = [];

afterEach(() => {
  while (views.length) {
    const v = views.pop();
    v?.destroy();
  }
});

function makeView(doc: string): EditorView {
  const state = EditorState.create({ doc });
  const view = new EditorView({ state, parent: document.body });
  views.push(view);
  return view;
}

function proposal(
  paragraphId: string,
  before: string,
  after: string
): ProofreadProposal {
  return {
    paragraphId,
    before,
    after,
    rationale: "test",
    categories: ["orthography"],
    ruleIds: [],
  };
}

describe("parseStartOffset", () => {
  it("parses the trailing offset from a paragraphId", () => {
    expect(parseStartOffset("a3f9c1d2:142")).toBe(142);
    expect(parseStartOffset("deadbeef:0")).toBe(0);
  });

  it("returns -1 for malformed IDs", () => {
    expect(parseStartOffset("nope")).toBe(-1);
    expect(parseStartOffset("hash:NaN")).toBe(-1);
  });
});

describe("applyProposalInEditor", () => {
  it("replaces the `before` slice with `after` at the given offset", () => {
    const view = makeView("Mas kel kasa é grandi.\n\nSegundu pargrafu.");
    applyProposalInEditor(
      view,
      proposal("a:0", "Mas kel kasa é grandi.", "Ma kel kasa e grandi."),
      0
    );
    expect(view.state.doc.toString()).toBe(
      "Ma kel kasa e grandi.\n\nSegundu pargrafu."
    );
  });

  it("throws StaleProposalError when offset is out of bounds", () => {
    const view = makeView("Short doc.");
    expect(() =>
      applyProposalInEditor(view, proposal("a:0", "Larger doc here.", "x"), 0)
    ).toThrow(StaleProposalError);
  });

  it("throws StaleProposalError when the slice no longer matches `before`", () => {
    const view = makeView("First paragraph.\n\nSecond paragraph.");
    // User edited "First" to "Initial" before accepting; before-mismatch.
    expect(() =>
      applyProposalInEditor(
        view,
        proposal("a:0", "Modified paragraph.", "x"),
        0
      )
    ).toThrow(StaleProposalError);
  });

  it("preserves the rest of the document around the replaced span", () => {
    const view = makeView("ALPHA\n\nBETA\n\nGAMMA");
    applyProposalInEditor(view, proposal("b:7", "BETA", "BETA-FIXED"), 7);
    expect(view.state.doc.toString()).toBe("ALPHA\n\nBETA-FIXED\n\nGAMMA");
  });

  it("StaleProposalError carries the paragraphId + reason for the rail to dispatch on", () => {
    const view = makeView("ABC");
    try {
      applyProposalInEditor(view, proposal("x:0", "ZZZZZZ", "y"), 0);
      expect.fail("expected throw");
    } catch (err) {
      if (!(err instanceof StaleProposalError)) throw err;
      expect(err.paragraphId).toBe("x:0");
      expect(err.reason).toBe("out-of-bounds");
    }
  });
});
