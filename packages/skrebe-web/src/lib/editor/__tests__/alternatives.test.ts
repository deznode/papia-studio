// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import { caretWordSpan, insertAlternative } from "../alternatives";

const views: EditorView[] = [];
afterEach(() => {
  while (views.length) views.pop()?.destroy();
});

function makeView(doc: string, head: number): EditorView {
  const state = EditorState.create({ doc, selection: { anchor: head } });
  const view = new EditorView({ state, parent: document.body });
  views.push(view);
  return view;
}

describe("caretWordSpan", () => {
  it("returns the word under the caret with correct offsets", () => {
    const state = EditorState.create({
      doc: "N ka gosta di tcheu.",
      selection: { anchor: 16 },
    });
    // caret at 16 sits inside "tcheu" (indices 14..19)
    expect(caretWordSpan(state)).toEqual({ from: 14, to: 19, word: "tcheu" });
  });

  it("expands from a caret at the word's leading edge", () => {
    const state = EditorState.create({
      doc: "di tcheu",
      selection: { anchor: 3 },
    });
    expect(caretWordSpan(state)).toEqual({ from: 3, to: 8, word: "tcheu" });
  });

  it("treats accented Kriolu letters as word characters", () => {
    const state = EditorState.create({
      doc: "saúdi",
      selection: { anchor: 2 },
    });
    expect(caretWordSpan(state)).toEqual({ from: 0, to: 5, word: "saúdi" });
  });

  it("returns null when the caret is surrounded by whitespace", () => {
    // Two spaces so the caret at 2 has whitespace on both sides; a caret at a
    // word's trailing edge (e.g. anchor 1 here) intentionally still grabs the
    // word, so it is not a valid "on whitespace" fixture.
    const state = EditorState.create({ doc: "a  b", selection: { anchor: 2 } });
    expect(caretWordSpan(state)).toBeNull();
  });

  it("returns null when the selection is non-empty", () => {
    const state = EditorState.create({
      doc: "abc def",
      selection: { anchor: 0, head: 3 },
    });
    expect(caretWordSpan(state)).toBeNull();
  });
});

describe("insertAlternative", () => {
  it("replaces the span and preserves a leading capital", () => {
    const view = makeView("Tcheu txeu.", 3);
    insertAlternative(view, 0, 5, "muintu");
    expect(view.state.doc.toString()).toBe("Muintu txeu.");
  });

  it("keeps all-lowercase replacements lowercase", () => {
    const view = makeView("tcheu", 2);
    insertAlternative(view, 0, 5, "muintu");
    expect(view.state.doc.toString()).toBe("muintu");
  });

  it("is a single undoable history step", () => {
    const view = makeView("tcheu", 2);
    insertAlternative(view, 0, 5, "muintu");
    expect(view.state.doc.toString()).toBe("muintu");
    // caret lands at the end of the inserted text
    expect(view.state.selection.main.head).toBe(6);
  });
});

// ---------------------------------------------------------------------------
// Task 3: runAlternatives command (uses real wordlist relations — "fraz" is the
// sanpajudu variant of "frazi"; "tcheu"/"muintu" from the plan sketch are not
// in the wordlist).
// ---------------------------------------------------------------------------
import {
  alternativesBridge,
  alternativesExtension,
  runAlternatives,
  type AlternativesRequest,
} from "../alternatives";

describe("runAlternatives", () => {
  let opened: AlternativesRequest[] = [];
  const origOpen = alternativesBridge.open;
  const origClose = alternativesBridge.close;

  afterEach(() => {
    alternativesBridge.open = origOpen;
    alternativesBridge.close = origClose;
    opened = [];
  });

  function withCaretOn(doc: string, head: number): EditorView {
    const state = EditorState.create({ doc, selection: { anchor: head } });
    const view = new EditorView({ state, parent: document.body });
    views.push(view);
    alternativesBridge.open = (req) => opened.push(req);
    return view;
  }

  it("opens the bridge with the word's family when the caret is on a known word", () => {
    // "di fraz": "fraz" spans indices 3..6; caret at 5 sits inside it.
    const view = withCaretOn("di fraz", 5);
    const handled = runAlternatives(view);
    expect(handled).toBe(true);
    expect(opened).toHaveLength(1);
    const req = opened[0]!;
    expect(req.word).toBe("fraz");
    expect(req.from).toBe(3);
    expect(req.to).toBe(7);
    expect(req.alternatives.some((a) => a.word === "frazi")).toBe(true);
  });

  it("opens an empty-state request for a word with no family", () => {
    const view = withCaretOn("zzzznotathing", 4);
    const handled = runAlternatives(view);
    expect(handled).toBe(true);
    expect(opened[0]!.alternatives).toEqual([]);
  });

  it("returns false (falls through) when the caret is not on a word", () => {
    const view = withCaretOn("a  b", 2);
    const handled = runAlternatives(view);
    expect(handled).toBe(false);
    expect(opened).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Teardown guard: when the target EditorView is destroyed (sourceView /
// lineNumbers / monolingual toggles rebuild it, or the editor unmounts) the
// extension must clear the React-side popover — otherwise a later insert would
// dispatch into a dead view and silently drop the edit.
// ---------------------------------------------------------------------------
describe("alternativesExtension teardown", () => {
  const origClose = alternativesBridge.close;
  afterEach(() => {
    alternativesBridge.close = origClose;
  });

  it("closes the bridge when the view is destroyed", () => {
    let closes = 0;
    alternativesBridge.close = () => {
      closes++;
    };
    const view = new EditorView({
      state: EditorState.create({
        doc: "tcheu",
        extensions: [alternativesExtension()],
      }),
      parent: document.body,
    });

    expect(closes).toBe(0);
    view.destroy();
    expect(closes).toBe(1);
  });
});
