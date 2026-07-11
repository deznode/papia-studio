// @vitest-environment happy-dom
import { StrictMode, type ReactNode } from "react";
import { afterEach, expect, it } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

// StrictMode double-invokes state updaters in dev; running the insert test under
// it guards against reintroducing a side effect inside a setState updater (which
// would dispatch the CM6 replace twice against a stale range and crash).
const strict = ({ children }: { children: ReactNode }) => (
  <StrictMode>{children}</StrictMode>
);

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

it("onInsert replaces the span via the view exactly once and clears state", () => {
  const { result } = renderHook(() => useAlternativesPopover(), {
    wrapper: strict,
  });
  const r = req({});
  act(() => alternativesBridge.open(r));
  // "muintu" (6) replaces "tcheu" (0..5). If the replace fired twice (impure
  // updater under StrictMode) the second dispatch would hit a stale range and
  // throw, or double-apply — asserting the exact result catches both.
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
