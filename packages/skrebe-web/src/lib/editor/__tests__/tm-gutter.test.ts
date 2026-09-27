// @vitest-environment happy-dom
import { describe, it, expect, afterEach, beforeAll } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import {
  tmGutterField,
  updateTMGutterDecorations,
  type TMGutterDecoration,
} from "../tm-gutter";
import { extensionLabels } from "../extension-labels";
import { CATALOGS } from "@/test/intl";

// The page wires this via `useEditorExtensionLabels`; here, English directly.
beforeAll(() => {
  extensionLabels.current = {
    ...extensionLabels.current,
    tmPartial: CATALOGS.en.translationMemory.gutterPartial,
  };
});

const views: EditorView[] = [];

afterEach(() => {
  while (views.length) {
    const v = views.pop();
    v?.destroy();
  }
});

function createView(doc: string): EditorView {
  const state = EditorState.create({
    doc,
    extensions: [tmGutterField],
  });
  const view = new EditorView({ state, parent: document.body });
  views.push(view);
  return view;
}

describe("tm-gutter", () => {
  it("renders no markers when no decorations dispatched", () => {
    const view = createView("Hello\n\nWorld");
    expect(view.dom.querySelectorAll(".cm-tm-marker").length).toBe(0);
  });

  it("renders cm-tm-exact for 100% band markers", () => {
    const view = createView("Hello\n\nWorld");
    updateTMGutterDecorations(view, [
      { start: 0, end: 5, band: "100%" },
      { start: 7, end: 12, band: "100%" },
    ]);
    expect(view.dom.querySelectorAll(".cm-tm-exact").length).toBe(2);
    expect(view.dom.querySelectorAll(".cm-tm-marker").length).toBe(2);
  });

  it("renders cm-tm-high-fuzzy for 95-99% and 85-94% bands", () => {
    const view = createView("Line one\n\nLine two\n\nLine three");
    updateTMGutterDecorations(view, [
      { start: 0, end: 8, band: "95-99%" },
      { start: 10, end: 18, band: "85-94%" },
    ]);
    expect(view.dom.querySelectorAll(".cm-tm-high-fuzzy").length).toBe(2);
  });

  it("renders cm-tm-low-fuzzy for 75-84% bands", () => {
    const view = createView("One\n\nTwo");
    updateTMGutterDecorations(view, [{ start: 0, end: 3, band: "75-84%" }]);
    expect(view.dom.querySelectorAll(".cm-tm-low-fuzzy").length).toBe(1);
  });

  it("uses correct CSS class per band across mixed input", () => {
    const view = createView("a\n\nb\n\nc\n\nd");
    const decorations: TMGutterDecoration[] = [
      { start: 0, end: 1, band: "100%" },
      { start: 3, end: 4, band: "85-94%" },
      { start: 6, end: 7, band: "75-84%" },
      { start: 9, end: 10, band: "95-99%" },
    ];
    updateTMGutterDecorations(view, decorations);
    expect(view.dom.querySelectorAll(".cm-tm-exact").length).toBe(1);
    expect(view.dom.querySelectorAll(".cm-tm-high-fuzzy").length).toBe(2);
    expect(view.dom.querySelectorAll(".cm-tm-low-fuzzy").length).toBe(1);
  });

  it("populates title attribute when matchedSource and matchedTarget present", () => {
    const view = createView("Hello\n\nWorld");
    updateTMGutterDecorations(view, [
      {
        start: 0,
        end: 5,
        band: "100%",
        matchedSource: "Hello world",
        matchedTarget: "Ola mundu",
      },
    ]);
    const marker = view.dom.querySelector(".cm-tm-exact");
    expect(marker?.getAttribute("title")).toContain("Hello world");
    expect(marker?.getAttribute("title")).toContain("Ola mundu");
    expect(marker?.getAttribute("title")).toContain("100%");
  });

  it("omits title attribute when matchedSource/matchedTarget absent", () => {
    const view = createView("Hello\n\nWorld");
    updateTMGutterDecorations(view, [{ start: 0, end: 5, band: "100%" }]);
    const marker = view.dom.querySelector(".cm-tm-exact");
    expect(marker?.getAttribute("title")).toBeNull();
  });

  it("clears markers when dispatched with empty array", () => {
    const view = createView("Hello\n\nWorld");
    updateTMGutterDecorations(view, [{ start: 0, end: 5, band: "100%" }]);
    expect(view.dom.querySelectorAll(".cm-tm-marker").length).toBe(1);
    updateTMGutterDecorations(view, []);
    expect(view.dom.querySelectorAll(".cm-tm-marker").length).toBe(0);
  });

  it("drops markers whose underlying range is fully deleted", () => {
    const view = createView("Hello\n\nWorld");
    updateTMGutterDecorations(view, [
      { start: 0, end: 5, band: "100%" },
      { start: 7, end: 12, band: "100%" },
    ]);
    expect(view.dom.querySelectorAll(".cm-tm-exact").length).toBe(2);

    // Delete entire document — both markers' lines are gone
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: "" },
    });
    expect(view.dom.querySelectorAll(".cm-tm-exact").length).toBe(0);
  });

  it("preserves marker when only the end position falls inside a deleted range", () => {
    // Decoration covers "ABCDE" (start=0, end=5). The marker only renders
    // on the line containing `start`; `end` is metadata. If the user
    // deletes content that overlaps `end` but not `start`, the marker
    // must survive (FR-011: marker disappears only when paragraph head is
    // deleted, not when trailing content shrinks).
    const view = createView("ABCDEFGH");
    updateTMGutterDecorations(view, [{ start: 0, end: 5, band: "100%" }]);
    expect(view.dom.querySelectorAll(".cm-tm-exact").length).toBe(1);

    // Delete "EFGH" (offsets 4-8). end=5 is inside the deletion; start=0
    // survives. Pre-fix this dropped the whole decoration; post-fix the
    // marker line is preserved (end clamps via MapMode.Simple).
    view.dispatch({ changes: { from: 4, to: 8, insert: "" } });
    expect(view.dom.querySelectorAll(".cm-tm-exact").length).toBe(1);
  });

  it("collapses multiple decorations on the same line to one marker", () => {
    const view = createView("Hello world this is one paragraph");
    updateTMGutterDecorations(view, [
      { start: 0, end: 5, band: "100%" },
      { start: 6, end: 11, band: "85-94%" },
    ]);
    // Both decorations target the same (only) line — single marker expected
    expect(view.dom.querySelectorAll(".cm-tm-marker").length).toBe(1);
  });

  it("skips decorations whose start is out of doc bounds", () => {
    const view = createView("Hello");
    updateTMGutterDecorations(view, [
      { start: 0, end: 5, band: "100%" },
      { start: 999, end: 1000, band: "100%" }, // out of bounds
    ]);
    expect(view.dom.querySelectorAll(".cm-tm-exact").length).toBe(1);
  });

  it("renders cm-tm-partial and appends (partial) to the tooltip when partial is true", () => {
    const view = createView("Hello\n\nWorld");
    updateTMGutterDecorations(view, [
      {
        start: 0,
        end: 5,
        band: "100%",
        matchedSource: "Hello.",
        matchedTarget: "Ola.",
        partial: true,
      },
    ]);
    const marker = view.dom.querySelector(".cm-tm-exact");
    expect(view.dom.querySelectorAll(".cm-tm-partial").length).toBe(1);
    expect(marker?.classList.contains("cm-tm-partial")).toBe(true);
    expect(marker?.getAttribute("title")).toContain("(partial)");
  });

  it("omits cm-tm-partial and does not append (partial) when partial is false or absent", () => {
    const view = createView("Hello\n\nWorld");
    updateTMGutterDecorations(view, [
      {
        start: 0,
        end: 5,
        band: "100%",
        matchedSource: "Hello.",
        matchedTarget: "Ola.",
        partial: false,
      },
    ]);
    const marker = view.dom.querySelector(".cm-tm-exact");
    expect(view.dom.querySelectorAll(".cm-tm-partial").length).toBe(0);
    expect(marker?.getAttribute("title")).not.toContain("(partial)");
  });
});
