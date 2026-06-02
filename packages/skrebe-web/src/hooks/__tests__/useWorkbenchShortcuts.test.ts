// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useWorkbenchShortcuts } from "../useWorkbenchShortcuts";

/**
 * The hook reads navigator.platform once per keydown to decide
 * Mod=meta (mac) vs Mod=ctrl (other). Force non-mac in tests so we
 * only need to send ctrlKey.
 */
function forceNonMac(): void {
  Object.defineProperty(window.navigator, "platform", {
    value: "Linux x86_64",
    configurable: true,
  });
}

function dispatchKey(
  key: string,
  init: KeyboardEventInit & { target?: EventTarget } = {}
): KeyboardEvent {
  const { target, ...rest } = init;
  const event = new KeyboardEvent("keydown", {
    key,
    cancelable: true,
    bubbles: true,
    ...rest,
  });
  if (target) {
    Object.defineProperty(event, "target", { value: target });
  }
  window.dispatchEvent(event);
  return event;
}

describe("useWorkbenchShortcuts", () => {
  beforeEach(() => {
    forceNonMac();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("'/' fires onSearchFocus when target is BODY", () => {
    const onSearchFocus = vi.fn();
    renderHook(() => useWorkbenchShortcuts({ onSearchFocus }));

    const event = dispatchKey("/", { target: document.body });

    expect(onSearchFocus).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("'/' is suppressed when target is INPUT", () => {
    const onSearchFocus = vi.fn();
    renderHook(() => useWorkbenchShortcuts({ onSearchFocus }));

    const input = document.createElement("input");
    document.body.appendChild(input);
    dispatchKey("/", { target: input });

    expect(onSearchFocus).not.toHaveBeenCalled();
  });

  it("'/' is suppressed inside contenteditable", () => {
    const onSearchFocus = vi.fn();
    renderHook(() => useWorkbenchShortcuts({ onSearchFocus }));

    const div = document.createElement("div");
    // jsdom doesn't compute `isContentEditable` from the attribute; stub
    // the getter on the test element so the hook's guard sees `true`.
    Object.defineProperty(div, "isContentEditable", { value: true });
    document.body.appendChild(div);
    dispatchKey("/", { target: div });

    expect(onSearchFocus).not.toHaveBeenCalled();
  });

  it("Escape always fires onEscape, even inside INPUT", () => {
    const onEscape = vi.fn();
    renderHook(() => useWorkbenchShortcuts({ onEscape }));

    const input = document.createElement("input");
    document.body.appendChild(input);
    dispatchKey("Escape", { target: input });

    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it("Ctrl+S fires onSave regardless of target", () => {
    const onSave = vi.fn();
    renderHook(() => useWorkbenchShortcuts({ onSave }));

    const input = document.createElement("input");
    document.body.appendChild(input);
    const event = dispatchKey("s", { ctrlKey: true, target: input });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("Ctrl+Enter fires onSubmit", () => {
    const onSubmit = vi.fn();
    renderHook(() => useWorkbenchShortcuts({ onSubmit }));

    dispatchKey("Enter", { ctrlKey: true, target: document.body });

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("ArrowDown / ArrowUp fire navigation, but NOT inside INPUT", () => {
    const onNext = vi.fn();
    const onPrev = vi.fn();
    renderHook(() => useWorkbenchShortcuts({ onNext, onPrev }));

    dispatchKey("ArrowDown", { target: document.body });
    dispatchKey("ArrowUp", { target: document.body });
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onPrev).toHaveBeenCalledTimes(1);

    const input = document.createElement("input");
    document.body.appendChild(input);
    dispatchKey("ArrowDown", { target: input });
    dispatchKey("ArrowUp", { target: input });
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onPrev).toHaveBeenCalledTimes(1);
  });

  it("'x' fires onToggleBulk, accepts upper-case X", () => {
    const onToggleBulk = vi.fn();
    renderHook(() => useWorkbenchShortcuts({ onToggleBulk }));

    dispatchKey("x", { target: document.body });
    dispatchKey("X", { target: document.body });

    expect(onToggleBulk).toHaveBeenCalledTimes(2);
  });

  it("enabled: false disables every shortcut", () => {
    const onSearchFocus = vi.fn();
    const onEscape = vi.fn();
    const onSave = vi.fn();
    renderHook(() =>
      useWorkbenchShortcuts({
        enabled: false,
        onSearchFocus,
        onEscape,
        onSave,
      })
    );

    dispatchKey("/", { target: document.body });
    dispatchKey("Escape", { target: document.body });
    dispatchKey("s", { ctrlKey: true, target: document.body });

    expect(onSearchFocus).not.toHaveBeenCalled();
    expect(onEscape).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("removes listener on unmount", () => {
    const onSearchFocus = vi.fn();
    const { unmount } = renderHook(() =>
      useWorkbenchShortcuts({ onSearchFocus })
    );

    unmount();
    dispatchKey("/", { target: document.body });

    expect(onSearchFocus).not.toHaveBeenCalled();
  });

  it("undefined callbacks are no-ops (does not throw)", () => {
    renderHook(() => useWorkbenchShortcuts({}));

    expect(() => {
      dispatchKey("/", { target: document.body });
      dispatchKey("Escape", { target: document.body });
      dispatchKey("s", { ctrlKey: true, target: document.body });
      dispatchKey("x", { target: document.body });
    }).not.toThrow();
  });

  // ---- Spec 050 proofread rail bindings (T-16) ----

  it("j/k fire next/prev proposal when proofreadRailActive=true", () => {
    const onNextProposal = vi.fn();
    const onPrevProposal = vi.fn();
    renderHook(() =>
      useWorkbenchShortcuts({
        onNextProposal,
        onPrevProposal,
        proofreadRailActive: true,
      })
    );

    dispatchKey("j", { target: document.body });
    dispatchKey("k", { target: document.body });

    expect(onNextProposal).toHaveBeenCalledTimes(1);
    expect(onPrevProposal).toHaveBeenCalledTimes(1);
  });

  it("y/n + uppercase Y/N fire accept/reject when proofreadRailActive=true", () => {
    const onAcceptProposal = vi.fn();
    const onRejectProposal = vi.fn();
    renderHook(() =>
      useWorkbenchShortcuts({
        onAcceptProposal,
        onRejectProposal,
        proofreadRailActive: true,
      })
    );

    dispatchKey("y", { target: document.body });
    dispatchKey("Y", { target: document.body });
    dispatchKey("n", { target: document.body });
    dispatchKey("N", { target: document.body });

    expect(onAcceptProposal).toHaveBeenCalledTimes(2);
    expect(onRejectProposal).toHaveBeenCalledTimes(2);
  });

  it("ArrowDown/ArrowUp route to proposal handlers when rail is active, suppressing onNext/onPrev", () => {
    const onNext = vi.fn();
    const onPrev = vi.fn();
    const onNextProposal = vi.fn();
    const onPrevProposal = vi.fn();
    renderHook(() =>
      useWorkbenchShortcuts({
        onNext,
        onPrev,
        onNextProposal,
        onPrevProposal,
        proofreadRailActive: true,
      })
    );

    dispatchKey("ArrowDown", { target: document.body });
    dispatchKey("ArrowUp", { target: document.body });

    expect(onNextProposal).toHaveBeenCalledTimes(1);
    expect(onPrevProposal).toHaveBeenCalledTimes(1);
    expect(onNext).not.toHaveBeenCalled();
    expect(onPrev).not.toHaveBeenCalled();
  });

  it("proofread rail bindings are inactive when proofreadRailActive=false", () => {
    const onNextProposal = vi.fn();
    const onAcceptProposal = vi.fn();
    const onToggleBulk = vi.fn();
    renderHook(() =>
      useWorkbenchShortcuts({
        onNextProposal,
        onAcceptProposal,
        onToggleBulk,
        proofreadRailActive: false,
      })
    );

    dispatchKey("j", { target: document.body });
    dispatchKey("y", { target: document.body });
    dispatchKey("x", { target: document.body });

    expect(onNextProposal).not.toHaveBeenCalled();
    expect(onAcceptProposal).not.toHaveBeenCalled();
    // The non-proofread handlers still fire normally.
    expect(onToggleBulk).toHaveBeenCalledTimes(1);
  });

  it("proofread bindings respect the editable-target guard (no-op inside INPUT)", () => {
    const onNextProposal = vi.fn();
    const onAcceptProposal = vi.fn();
    renderHook(() =>
      useWorkbenchShortcuts({
        onNextProposal,
        onAcceptProposal,
        proofreadRailActive: true,
      })
    );

    const input = document.createElement("input");
    document.body.appendChild(input);
    dispatchKey("j", { target: input });
    dispatchKey("y", { target: input });

    expect(onNextProposal).not.toHaveBeenCalled();
    expect(onAcceptProposal).not.toHaveBeenCalled();
  });
});
