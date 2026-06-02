// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import {
  StaleProposalError,
  applyProposalInEditor,
  parseHashPrefix,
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

  it("throws hash-mismatch when expectedParagraphHash disagrees with the paragraphId prefix (T-24)", () => {
    const view = makeView("Mas kel kasa é grandi.");
    // paragraphId hash-prefix is "a3f9c1d2"; live hash starts with "deadbeef".
    expect(() =>
      applyProposalInEditor(
        view,
        proposal(
          "a3f9c1d2:0",
          "Mas kel kasa é grandi.",
          "Ma kel kasa e grandi."
        ),
        0,
        { expectedParagraphHash: "deadbeefcafebabe" }
      )
    ).toThrow(StaleProposalError);
  });

  it("accepts when expectedParagraphHash matches the paragraphId prefix (T-24 happy path)", () => {
    const view = makeView("Mas kel kasa é grandi.");
    applyProposalInEditor(
      view,
      proposal("a3f9c1d2:0", "Mas kel kasa é grandi.", "Ma kel kasa e grandi."),
      0,
      { expectedParagraphHash: "a3f9c1d2" }
    );
    expect(view.state.doc.toString()).toBe("Ma kel kasa e grandi.");
  });

  it("accepts when expectedParagraphHash is a full SHA-1 (compares 8-char prefix)", () => {
    const view = makeView("hello world");
    applyProposalInEditor(
      view,
      proposal("a3f9c1d2:0", "hello world", "hello, world"),
      0,
      { expectedParagraphHash: "a3f9c1d2cafebabedeadbeef0011223344556677" }
    );
    expect(view.state.doc.toString()).toBe("hello, world");
  });

  it("preserves W3 behavior when expectedParagraphHash is omitted (no hash check)", () => {
    const view = makeView("hello world");
    applyProposalInEditor(
      view,
      proposal("a3f9c1d2:0", "hello world", "ola mundo"),
      0
    );
    expect(view.state.doc.toString()).toBe("ola mundo");
  });
});

describe("parseHashPrefix", () => {
  it("extracts the prefix before the colon", () => {
    expect(parseHashPrefix("a3f9c1d2:142")).toBe("a3f9c1d2");
    expect(parseHashPrefix("deadbeef:0")).toBe("deadbeef");
  });

  it("returns empty string for malformed IDs", () => {
    expect(parseHashPrefix("nope")).toBe("");
    expect(parseHashPrefix("")).toBe("");
  });
});
