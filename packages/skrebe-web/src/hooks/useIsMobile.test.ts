// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useIsMobile } from "./useIsMobile";

// Mock matchMedia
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
    // Helper to simulate a change
    _setMatches(newMatches: boolean) {
      mql.matches = newMatches;
      listeners.forEach((cb) =>
        cb({ matches: newMatches } as MediaQueryListEvent)
      );
    },
    _listeners: listeners,
  };
  return mql;
}

describe("useIsMobile", () => {
  let mql: ReturnType<typeof createMatchMedia>;

  beforeEach(() => {
    mql = createMatchMedia(false);
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => mql)
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns false at/above 768px (default breakpoint)", () => {
    mql.matches = false;
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);
  });

  it("returns true below 768px", () => {
    mql.matches = true;
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(true);
  });

  it("accepts custom breakpoint", () => {
    mql.matches = true;
    const { result } = renderHook(() => useIsMobile(640));
    expect(result.current).toBe(true);
    expect(window.matchMedia).toHaveBeenCalledWith("(max-width: 639px)");
  });

  it("updates live on viewport change", () => {
    mql.matches = false;
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);

    act(() => {
      mql._setMatches(true);
    });

    expect(result.current).toBe(true);
  });

  it("cleans up event listener on unmount", () => {
    const { unmount } = renderHook(() => useIsMobile());
    expect(mql.addEventListener).toHaveBeenCalledTimes(1);
    unmount();
    expect(mql.removeEventListener).toHaveBeenCalledTimes(1);
  });
});
