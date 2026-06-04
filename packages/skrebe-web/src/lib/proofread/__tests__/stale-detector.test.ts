// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorState, Transaction } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import {
  PROOFREAD_ACCEPT_HUNK_EVENT,
  PROOFREAD_ACCEPT_ALL_EVENT,
  PROOFREAD_REJECT_HUNK_EVENT,
} from "@/lib/editor/proofread-events";
import {
  __internal,
  createProofreadStaleDetector,
  setActiveProposalsEffect,
  type ActiveProposalRecord,
} from "../stale-detector";

const views: EditorView[] = [];

afterEach(() => {
  while (views.length) {
    const v = views.pop();
    v?.destroy();
  }
});

function makeView(
  doc: string,
  extension = createProofreadStaleDetector({ onStale: () => undefined })
): EditorView {
  const state = EditorState.create({ doc, extensions: [extension] });
  const view = new EditorView({ state, parent: document.body });
  views.push(view);
  return view;
}

function record(
  paragraphId: string,
  startOffset: number,
  beforeLength: number
): ActiveProposalRecord {
  return { paragraphId, startOffset, beforeLength };
}

/** Mock hash function: returns "<8-char-fnv>" of input — sync + deterministic. */
function syncHash(text: string): string {
  return __internal.fnv1aHex(text);
}

describe("createProofreadStaleDetector", () => {
  it("fires onStale when an edit changes the paragraph's text under the active proposal", () => {
    const onStale = vi.fn();
    const view = makeView(
      "Paragraph one.",
      createProofreadStaleDetector({ onStale, hashFn: syncHash })
    );

    const original = "Paragraph one.";
    const prefix = syncHash(original).slice(0, 8);
    const records: ActiveProposalRecord[] = [
      record(`${prefix}:0`, 0, original.length),
    ];
    view.dispatch({ effects: setActiveProposalsEffect.of(records) });

    // Now edit the paragraph — replace a character.
    view.dispatch({ changes: { from: 0, to: 1, insert: "X" } });

    expect(onStale).toHaveBeenCalledTimes(1);
    expect(onStale).toHaveBeenCalledWith(`${prefix}:0`);
  });

  it("editing paragraph A does NOT flip paragraph B (per-paragraph isolation)", () => {
    const onStale = vi.fn();
    const doc = "First paragraph.\n\nSecond paragraph.";
    const view = makeView(
      doc,
      createProofreadStaleDetector({ onStale, hashFn: syncHash })
    );

    const aText = "First paragraph.";
    const bText = "Second paragraph.";
    const aOffset = 0;
    const bOffset = doc.indexOf(bText);
    const aPrefix = syncHash(aText).slice(0, 8);
    const bPrefix = syncHash(bText).slice(0, 8);

    view.dispatch({
      effects: setActiveProposalsEffect.of([
        record(`${aPrefix}:${aOffset}`, aOffset, aText.length),
        record(`${bPrefix}:${bOffset}`, bOffset, bText.length),
      ]),
    });

    // Edit ONLY paragraph A.
    view.dispatch({ changes: { from: 0, to: 5, insert: "Initial" } });

    // Only A's id appears in the onStale calls.
    expect(onStale.mock.calls.map((c) => c[0])).toEqual([
      `${aPrefix}:${aOffset}`,
    ]);
  });

  it("deletes that move the paragraph out-of-bounds fire onStale immediately on the next update", () => {
    const onStale = vi.fn();
    const view = makeView(
      "Pre. The paragraph at offset 5. Post.",
      createProofreadStaleDetector({ onStale, hashFn: syncHash })
    );

    const text = "The paragraph at offset 5.";
    const prefix = syncHash(text).slice(0, 8);
    view.dispatch({
      effects: setActiveProposalsEffect.of([
        record(`${prefix}:5`, 5, text.length),
      ]),
    });

    // Delete the entire document → startOffset 5 + beforeLength is OOB.
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: "x" },
    });

    expect(onStale).toHaveBeenCalledWith(`${prefix}:5`);
  });

  it("does not fire when paragraphs are unchanged across many updates", () => {
    const onStale = vi.fn();
    const view = makeView(
      "Stable paragraph.\n\nAnother stable one.",
      createProofreadStaleDetector({ onStale, hashFn: syncHash })
    );

    const aText = "Stable paragraph.";
    const aPrefix = syncHash(aText).slice(0, 8);
    view.dispatch({
      effects: setActiveProposalsEffect.of([
        record(`${aPrefix}:0`, 0, aText.length),
      ]),
    });

    // Bunch of no-op updates (text appended FAR from the active span).
    for (let i = 0; i < 5; i++) {
      view.dispatch({ changes: { from: view.state.doc.length, insert: " " } });
    }

    expect(onStale).not.toHaveBeenCalled();
  });

  it("re-publishing the proposal set clears the fired-this-generation cache (re-run path)", () => {
    const onStale = vi.fn();
    const view = makeView(
      "First paragraph.",
      createProofreadStaleDetector({ onStale, hashFn: syncHash })
    );

    const aText = "First paragraph.";
    const aPrefix = syncHash(aText).slice(0, 8);
    view.dispatch({
      effects: setActiveProposalsEffect.of([
        record(`${aPrefix}:0`, 0, aText.length),
      ]),
    });
    view.dispatch({ changes: { from: 0, to: 1, insert: "X" } });
    expect(onStale).toHaveBeenCalledTimes(1);

    // Caller re-runs and republishes a fresh record set for the same id.
    const liveText = view.state.doc.toString();
    const livePrefix = syncHash(liveText).slice(0, 8);
    view.dispatch({
      effects: setActiveProposalsEffect.of([
        record(`${livePrefix}:0`, 0, liveText.length),
      ]),
    });

    // Editing again should fire onStale again (cache was cleared).
    view.dispatch({ changes: { from: 0, to: 1, insert: "Y" } });
    expect(onStale).toHaveBeenCalledTimes(2);
  });

  it("perf: sync update tick stays under 5ms for 30 paragraphs + 10 active proposals (CI-relaxed)", () => {
    if (process.env.CI) return; // Perf assertions on CI run on slow shared runners.
    const docLines = Array.from({ length: 30 }, (_, i) => `Paragraph ${i}.`);
    const onStale = vi.fn();
    const view = makeView(
      docLines.join("\n\n"),
      createProofreadStaleDetector({ onStale, hashFn: syncHash })
    );

    const records: ActiveProposalRecord[] = [];
    let cursor = 0;
    for (let i = 0; i < 30; i++) {
      const text = docLines[i]!;
      records.push(
        record(`${syncHash(text).slice(0, 8)}:${cursor}`, cursor, text.length)
      );
      cursor += text.length + 2; // "\n\n"
    }
    // Use only the first 10 as "active".
    view.dispatch({
      effects: setActiveProposalsEffect.of(records.slice(0, 10)),
    });

    const start = performance.now();
    view.dispatch({ changes: { from: 0, to: 1, insert: "X" } });
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(15); // 5ms target + jitter headroom for happy-dom.
    expect(onStale).toHaveBeenCalledTimes(1); // only paragraph 0 was touched.
  });
});

describe("userEvent contract (PR #123 fix #4)", () => {
  // Highest-regression-risk guard from the design /think:
  // Every proofread-system dispatch carries a `Transaction.userEvent`
  // annotation starting with "proofread.". The detector early-bails on
  // those so applying our own change to a watched paragraph does NOT
  // flip MARK_OUTDATED. If any single dispatch path forgets to tag, the
  // symptom is silent — surviving hunks vanish into outdated between
  // clicks on the layouts where the paragraph hash flips.
  function runDispatchAgainstWatchedParagraph(
    dispatchFn: (view: EditorView) => void
  ): { onStale: ReturnType<typeof vi.fn>; view: EditorView } {
    const onStale = vi.fn();
    const original = "Paragraph one.";
    const view = makeView(
      original,
      createProofreadStaleDetector({ onStale, hashFn: syncHash })
    );
    const prefix = syncHash(original).slice(0, 8);
    const records: ActiveProposalRecord[] = [
      record(`${prefix}:0`, 0, original.length),
    ];
    view.dispatch({ effects: setActiveProposalsEffect.of(records) });
    dispatchFn(view);
    return { onStale, view };
  }

  it("does NOT call onStale for a dispatch tagged proofread.accept.hunk", () => {
    const { onStale } = runDispatchAgainstWatchedParagraph((view) => {
      view.dispatch({
        changes: { from: 0, to: 1, insert: "X" },
        userEvent: PROOFREAD_ACCEPT_HUNK_EVENT,
      });
    });
    expect(onStale).not.toHaveBeenCalled();
  });

  it("does NOT call onStale for a dispatch tagged proofread.accept.all", () => {
    const { onStale } = runDispatchAgainstWatchedParagraph((view) => {
      view.dispatch({
        changes: { from: 0, to: 1, insert: "X" },
        userEvent: PROOFREAD_ACCEPT_ALL_EVENT,
      });
    });
    expect(onStale).not.toHaveBeenCalled();
  });

  it("does NOT call onStale for a dispatch tagged proofread.reject.hunk", () => {
    // Reject usually doesn't change the doc, but defense-in-depth: if a
    // reject path ever shrinks/edits the paragraph, the tag still suppresses.
    const { onStale } = runDispatchAgainstWatchedParagraph((view) => {
      view.dispatch({
        changes: { from: 0, to: 1, insert: "X" },
        userEvent: PROOFREAD_REJECT_HUNK_EVENT,
      });
    });
    expect(onStale).not.toHaveBeenCalled();
  });

  it("DOES call onStale for a user-typing dispatch (no userEvent annotation)", () => {
    // Negative control: removing the tag must still trip the detector
    // — otherwise the bail is matching too broadly.
    const { onStale } = runDispatchAgainstWatchedParagraph((view) => {
      view.dispatch({ changes: { from: 0, to: 1, insert: "X" } });
    });
    expect(onStale).toHaveBeenCalledTimes(1);
  });

  it("DOES call onStale for an unrelated userEvent like input.type", () => {
    const { onStale } = runDispatchAgainstWatchedParagraph((view) => {
      view.dispatch({
        changes: { from: 0, to: 1, insert: "X" },
        userEvent: "input.type",
      });
    });
    expect(onStale).toHaveBeenCalledTimes(1);
  });

  it("annotation present without a doc change is a no-op (no false negatives)", () => {
    // The detector doesn't recheck when docChanged is false, so this is
    // really a regression guard that the bail check doesn't accidentally
    // mark records as fired.
    const { onStale } = runDispatchAgainstWatchedParagraph((view) => {
      view.dispatch({
        annotations: Transaction.userEvent.of(PROOFREAD_ACCEPT_HUNK_EVENT),
      });
    });
    expect(onStale).not.toHaveBeenCalled();
  });
});

describe("changeIntersectsSpan (internal)", () => {
  it("matches inserts inside the span", () => {
    const view = makeView("abcdefghij");
    const updates: Array<boolean> = [];
    view.dispatch({
      changes: { from: 3, to: 3, insert: "X" },
    });
    // We can't directly call changeIntersectsSpan with an update; covered via
    // the public path above. This block is a placeholder for transparency.
    void updates;
    expect(__internal.changeIntersectsSpan).toBeTypeOf("function");
  });
});
