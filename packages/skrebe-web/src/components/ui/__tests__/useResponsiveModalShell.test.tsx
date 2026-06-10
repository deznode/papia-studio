// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, render, act } from "@testing-library/react";
import { useResponsiveModalShell } from "../useResponsiveModalShell";

function createMatchMedia(matches: boolean) {
  const listeners: Array<(e: MediaQueryListEvent) => void> = [];
  const mql = {
    matches,
    addEventListener: vi.fn(
      (_: string, cb: (e: MediaQueryListEvent) => void) => {
        listeners.push(cb);
      }
    ),
    removeEventListener: vi.fn(
      (_: string, cb: (e: MediaQueryListEvent) => void) => {
        const idx = listeners.indexOf(cb);
        if (idx >= 0) listeners.splice(idx, 1);
      }
    ),
    _setMatches(newMatches: boolean) {
      mql.matches = newMatches;
      listeners.forEach((cb) =>
        cb({ matches: newMatches } as MediaQueryListEvent)
      );
    },
  };
  return mql;
}

describe("useResponsiveModalShell", () => {
  let mql: ReturnType<typeof createMatchMedia>;

  beforeEach(() => {
    mql = createMatchMedia(false); // desktop default
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => mql)
    );
    document.body.replaceChildren();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns isMobile=false at desktop widths", () => {
    const { result } = renderHook(() => useResponsiveModalShell());
    expect(result.current.isMobile).toBe(false);
  });

  it("returns isMobile=true below the breakpoint", () => {
    mql.matches = true;
    const { result } = renderHook(() => useResponsiveModalShell());
    expect(result.current.isMobile).toBe(true);
  });

  it("desktop Shell renders the Modal with role=dialog and the provided labelledBy", () => {
    const { result } = renderHook(() => useResponsiveModalShell());
    const Shell = result.current.Shell;
    const { container } = render(
      <Shell open onClose={() => {}} labelledBy="my-title">
        <h2 id="my-title">Hello</h2>
      </Shell>
    );
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute("aria-labelledby")).toBe("my-title");
  });

  it("mobile Shell renders the BottomSheet (no labelledBy prop on Modal)", () => {
    mql.matches = true;
    const { result } = renderHook(() => useResponsiveModalShell());
    const Shell = result.current.Shell;
    const { container } = render(
      <Shell open onClose={() => {}} labelledBy="ignored-on-mobile">
        <p data-testid="body">Hello</p>
      </Shell>
    );
    // BottomSheet renders its own dialog with aria-modal=true; the drag
    // handle sits in a rounded-t-xl wrapper, distinct from the Modal's
    // centered card.
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.className).toContain("rounded-t-xl");
  });

  it("Shell reference flips when the viewport crosses the breakpoint", () => {
    const { result } = renderHook(() => useResponsiveModalShell());
    const initial = result.current.Shell;

    act(() => {
      mql._setMatches(true);
    });

    expect(result.current.Shell).not.toBe(initial);
    expect(result.current.isMobile).toBe(true);
  });

  it("Shell reference is stable across re-renders when isMobile is unchanged", () => {
    const { result, rerender } = renderHook(() => useResponsiveModalShell());
    const first = result.current.Shell;
    rerender();
    expect(result.current.Shell).toBe(first);
  });

  it("honours a custom mobileBreakpoint via the underlying matchMedia query", () => {
    renderHook(() => useResponsiveModalShell({ mobileBreakpoint: 640 }));
    expect(window.matchMedia).toHaveBeenCalledWith("(max-width: 639px)");
  });
});
