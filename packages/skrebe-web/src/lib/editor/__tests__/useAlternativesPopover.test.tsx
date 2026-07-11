// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import { useAlternativesPopover } from "../useAlternativesPopover";
import { alternativesBridge, type AlternativesRequest } from "../alternatives";

const views: EditorView[] = [];
afterEach(() => {
  cleanup();
  while (views.length) views.pop()?.destroy();
});

function req(over: Partial<AlternativesRequest>): AlternativesRequest {
  const state = EditorState.create({ doc: "tcheu" });
  const view = new EditorView({ state, parent: document.body });
  views.push(view);
  return {
    word: "tcheu",
    from: 0,
    to: 5,
    alternatives: [{ word: "muintu", kind: "synonym" }],
    coords: { top: 10, left: 20 },
    view,
    ...over,
  };
}

it("returns null until the bridge opens, then exposes the request", () => {
  const { result } = renderHook(() => useAlternativesPopover());
  expect(result.current).toBeNull();
  act(() => alternativesBridge.open(req({})));
  expect(result.current?.word).toBe("tcheu");
  expect(result.current?.anchor).toEqual({ top: 10, left: 20 });
});

it("onInsert replaces the span via the view and clears state", () => {
  const { result } = renderHook(() => useAlternativesPopover());
  const r = req({});
  act(() => alternativesBridge.open(r));
  act(() => result.current!.onInsert({ word: "muintu", kind: "synonym" }));
  expect(r.view.state.doc.toString()).toBe("muintu");
  expect(result.current).toBeNull();
});

it("onClose clears state", () => {
  const { result } = renderHook(() => useAlternativesPopover());
  act(() => alternativesBridge.open(req({})));
  act(() => result.current!.onClose());
  expect(result.current).toBeNull();
});

it("bridge.close() clears state", () => {
  const { result } = renderHook(() => useAlternativesPopover());
  act(() => alternativesBridge.open(req({})));
  act(() => alternativesBridge.close());
  expect(result.current).toBeNull();
});
