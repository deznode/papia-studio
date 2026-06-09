// @vitest-environment happy-dom
/**
 * Regression test for the spec-050 follow-up bug: accepting one proposal
 * then accepting another would always throw `StaleProposalError`. Root
 * cause was the per-card handler reading `startOffset` straight out of the
 * second proposal's `paragraphId`, which still pointed at the pre-accept
 * doc position. The fix uses `findLiveParagraphByHashPrefix` to re-locate
 * the live offset by hash at accept time.
 *
 * The flow exercised here mirrors `handleProofreadAccept` in
 * `editor/[id]/page.tsx` minus the toast / reducer plumbing.
 */
import { afterEach, describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import {
  paragraphHash,
  paragraphId as buildParagraphId,
  segmentParagraphs,
} from "@papia/text-core";

import { applyProposalInEditor } from "@/lib/editor/proofread-apply";
import { findLiveParagraphByHashPrefix } from "../locate-paragraph";
import type { ProofreadProposal } from "@/lib/proofread/types";

const views: EditorView[] = [];

afterEach(() => {
  while (views.length) views.pop()?.destroy();
});

function makeView(doc: string): EditorView {
  const state = EditorState.create({ doc });
  const view = new EditorView({ state, parent: document.body });
  views.push(view);
  return view;
}

async function buildProposal(
  text: string,
  startOffset: number,
  after: string
): Promise<ProofreadProposal> {
  const hash = await paragraphHash(text);
  return {
    paragraphId: buildParagraphId({ hash, startOffset }),
    before: text,
    after,
    rationale: "test",
    categories: ["orthography"],
    ruleIds: [],
  };
}

async function acceptViaHandler(
  view: EditorView,
  proposal: ProofreadProposal
): Promise<void> {
  // Mirrors `handleProofreadAccept`: re-locate by hash, then apply.
  const match = await findLiveParagraphByHashPrefix(
    view.state.doc.toString(),
    proposal.paragraphId
  );
  if (!match) throw new Error("not-found");
  applyProposalInEditor(view, proposal, match.startOffset, {
    expectedParagraphHash: match.hash,
  });
}

describe("per-card accept sequence (regression)", () => {
  it("accepts proposal B after proposal A even when A's edit shifted B's offset", async () => {
    // Two paragraphs separated by blank line. Accepting A grows the doc by
    // +1 char, so B's stored startOffset becomes wrong.
    const paraA = "Mas kel kasa é grandi.";
    const paraB = "Segundu pargrafu.";
    const view = makeView(`${paraA}\n\n${paraB}`);

    const segments = segmentParagraphs(view.state.doc.toString());
    const segB = segments[1]!;

    const propA = await buildProposal(
      paraA,
      0,
      // +1 char → shifts paragraph B's offset by 1 to the right.
      "Mas kel kasa é grandiii."
    );
    const propB = await buildProposal(
      paraB,
      segB.startOffset,
      "Sigundu pargrafu."
    );

    // Accept A first.
    await acceptViaHandler(view, propA);
    expect(view.state.doc.toString()).toBe(
      "Mas kel kasa é grandiii.\n\nSegundu pargrafu."
    );

    // Accept B — this is the regression. Pre-fix, the per-card handler
    // used `propB.paragraphId`'s stale offset and threw `before-mismatch`.
    await expect(acceptViaHandler(view, propB)).resolves.toBeUndefined();
    expect(view.state.doc.toString()).toBe(
      "Mas kel kasa é grandiii.\n\nSigundu pargrafu."
    );
  });

  it("flips to not-found when the paragraph is gone (deleted or fully rewritten)", async () => {
    const view = makeView("Original paragraph.");
    const prop = await buildProposal(
      "Original paragraph.",
      0,
      "Fixed paragraph."
    );
    // User wholesale rewrote the paragraph before clicking accept.
    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: "Wholly new text.",
      },
    });
    await expect(acceptViaHandler(view, prop)).rejects.toThrow("not-found");
  });
});
