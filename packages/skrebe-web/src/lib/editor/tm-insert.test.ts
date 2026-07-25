import { describe, it, expect, vi } from "vitest";
import { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { deriveSegments, type ParagraphInfo } from "@papia/text-core";

import {
  confidenceToBand,
  lookupBandToDisplayBand,
  DISPLAY_BAND_STYLES,
  replaceParagraphAtOffset,
  TM_INSERT_USER_EVENT,
} from "./tm-insert";

/**
 * Build a DOM-free stand-in for an EditorView: a real CM6 `EditorState` (which
 * needs no DOM) supplies `state.doc`, and a spy captures `dispatch`. Cast
 * through `unknown` because `replaceParagraphAtOffset` only touches
 * `view.state.doc` + `view.dispatch`.
 */
function mockView(doc: string): {
  view: EditorView;
  dispatch: ReturnType<typeof vi.fn>;
} {
  const state = EditorState.create({ doc });
  const dispatch = vi.fn();
  const view = { state, dispatch } as unknown as EditorView;
  return { view, dispatch };
}

/** Paragraph at `i`, asserted present (the fixtures always have it). */
function paraAt(doc: string, i: number): ParagraphInfo {
  const p = deriveSegments(doc)[i];
  if (!p) throw new Error(`fixture missing paragraph ${i}`);
  return p;
}

describe("confidenceToBand", () => {
  it("maps an approved (1.0) entry to exact", () => {
    expect(confidenceToBand(1)).toBe("exact");
    expect(confidenceToBand(1.5)).toBe("exact");
  });
  it("maps 0.85–0.99 to high", () => {
    expect(confidenceToBand(0.99)).toBe("high");
    expect(confidenceToBand(0.85)).toBe("high");
  });
  it("maps 0.75–0.84 (and anything below) to low", () => {
    expect(confidenceToBand(0.84)).toBe("low");
    expect(confidenceToBand(0.75)).toBe("low");
    expect(confidenceToBand(0.5)).toBe("low");
  });
});

describe("lookupBandToDisplayBand", () => {
  it("collapses the 4 lookup bands into 3 display bands (matching tm-gutter)", () => {
    expect(lookupBandToDisplayBand("100%")).toBe("exact");
    expect(lookupBandToDisplayBand("95-99%")).toBe("high");
    expect(lookupBandToDisplayBand("85-94%")).toBe("high");
    expect(lookupBandToDisplayBand("75-84%")).toBe("low");
  });
});

describe("DISPLAY_BAND_STYLES", () => {
  it("exposes bar/chipBg/chipText for each display band", () => {
    for (const band of ["exact", "high", "low"] as const) {
      expect(DISPLAY_BAND_STYLES[band]).toEqual(
        expect.objectContaining({
          bar: expect.any(String),
          chipBg: expect.any(String),
          chipText: expect.any(String),
        })
      );
    }
  });
  it("uses the success token for exact", () => {
    expect(DISPLAY_BAND_STYLES.exact.bar).toContain("--success");
  });
});

describe("replaceParagraphAtOffset", () => {
  const doc = "First paragraph.\n\nSecond paragraph here.\n\nThird one.";

  it("replaces the paragraph containing the offset and tags the userEvent", () => {
    const second = paraAt(doc, 1);
    // cursor somewhere inside the second paragraph
    const offset = second.start + 3;
    const { view, dispatch } = mockView(doc);

    const ok = replaceParagraphAtOffset(view, offset, "Substituí.");

    expect(ok).toBe(true);
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith({
      changes: {
        from: second.start,
        to: second.end,
        insert: "Substituí.",
      },
      userEvent: TM_INSERT_USER_EVENT,
    });
  });

  it("honors a custom userEvent", () => {
    const { view, dispatch } = mockView(doc);
    replaceParagraphAtOffset(view, paraAt(doc, 0).start, "X", {
      userEvent: "custom.event",
    });
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ userEvent: "custom.event" })
    );
  });

  it("returns false and does not dispatch when no paragraph contains the offset", () => {
    const { view, dispatch } = mockView(doc);
    // Far past the end of the document.
    const ok = replaceParagraphAtOffset(view, doc.length + 50, "nope");
    expect(ok).toBe(false);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("guards on expectedText: skips dispatch when the live paragraph differs", () => {
    const { view, dispatch } = mockView(doc);
    const ok = replaceParagraphAtOffset(view, paraAt(doc, 0).start, "X", {
      expectedText: "Stale text that does not match.",
    });
    expect(ok).toBe(false);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("dispatches when expectedText matches the live paragraph", () => {
    const first = paraAt(doc, 0);
    const { view, dispatch } = mockView(doc);
    const ok = replaceParagraphAtOffset(view, first.start, "X", {
      expectedText: first.text,
    });
    expect(ok).toBe(true);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });
});
