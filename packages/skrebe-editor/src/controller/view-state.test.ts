import { describe, it, expect } from "vitest";
import {
  readPaneViewState,
  writePaneViewState,
  getEditorViewState,
  setEditorViewState,
  type ViewStateView,
} from "./view-state";

/**
 * Minimal fake CM6 view exposing only the slice the view-state helpers touch
 * (`state.selection.main.head`, `state.doc.length`, `scrollDOM.scrollTop`,
 * `dispatch`). Lets us prove the FR-003 round-trip invariant without mounting
 * CodeMirror.
 */
function makeFakeView(
  head: number,
  scrollTop: number,
  docLength: number
): ViewStateView & { dispatchCount: number } {
  let curHead = head;
  let curScroll = scrollTop;
  let dispatchCount = 0;
  const view = {
    get dispatchCount() {
      return dispatchCount;
    },
    state: {
      selection: {
        main: {
          get head() {
            return curHead;
          },
        },
      },
      doc: { length: docLength },
    },
    scrollDOM: {
      get scrollTop() {
        return curScroll;
      },
      set scrollTop(v: number) {
        curScroll = v;
      },
    },
    dispatch: (tr: { selection?: { anchor?: number } }) => {
      dispatchCount += 1;
      if (tr.selection?.anchor != null) curHead = tr.selection.anchor;
    },
  };
  return view as unknown as ViewStateView & { dispatchCount: number };
}

describe("readPaneViewState", () => {
  it("reads cursor head + scrollTop from a view", () => {
    const view = makeFakeView(12, 240, 100);
    expect(readPaneViewState(view)).toEqual({ cursor: 12, scrollTop: 240 });
  });

  it("returns null for a missing view", () => {
    expect(readPaneViewState(null)).toBeNull();
    expect(readPaneViewState(undefined)).toBeNull();
  });
});

describe("writePaneViewState", () => {
  it("restores cursor + scroll", () => {
    const view = makeFakeView(0, 0, 100);
    writePaneViewState(view, { cursor: 30, scrollTop: 150 });
    expect(readPaneViewState(view)).toEqual({ cursor: 30, scrollTop: 150 });
  });

  it("clamps cursor to the current document length", () => {
    const view = makeFakeView(0, 0, 40);
    writePaneViewState(view, { cursor: 999, scrollTop: 10 });
    expect(readPaneViewState(view)?.cursor).toBe(40);
  });

  it("is a no-op (no dispatch) when the cursor already matches", () => {
    const view = makeFakeView(7, 80, 100);
    writePaneViewState(view, { cursor: 7, scrollTop: 80 });
    expect(view.dispatchCount).toBe(0);
  });

  it("ignores a null pane", () => {
    const view = makeFakeView(7, 80, 100);
    writePaneViewState(view, null);
    expect(view.dispatchCount).toBe(0);
  });
});

describe("getEditorViewState / setEditorViewState round-trip (FR-003)", () => {
  it("setViewState(getViewState()) is a no-op on the view", () => {
    const source = makeFakeView(5, 100, 50);
    const target = makeFakeView(42, 360, 200);

    const captured = getEditorViewState(source, target);
    expect(captured).toEqual({
      source: { cursor: 5, scrollTop: 100 },
      target: { cursor: 42, scrollTop: 360 },
    });

    setEditorViewState(source, target, captured);

    // No selection moved → no dispatch fired on either pane.
    expect(source.dispatchCount).toBe(0);
    expect(target.dispatchCount).toBe(0);
    // State is unchanged.
    expect(getEditorViewState(source, target)).toEqual(captured);
  });

  it("handles a null (unrendered) source pane", () => {
    const target = makeFakeView(3, 20, 100);
    const captured = getEditorViewState(null, target);
    expect(captured.source).toBeNull();
    // Restoring onto a still-null source pane does not throw.
    expect(() => setEditorViewState(null, target, captured)).not.toThrow();
  });
});
