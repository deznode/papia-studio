// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useViewportAtLeast } from "@/hooks/useViewportAtLeast";

function mockMatchMedia(matches: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })
  );
}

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
    _listeners: listeners,
  };
  return mql;
}

describe("useViewportAtLeast", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("queries a min-width media query for the given breakpoint", () => {
    const spy = vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal("matchMedia", spy);
    renderHook(() => useViewportAtLeast(1440));
    expect(spy).toHaveBeenCalledWith("(min-width: 1440px)");
  });

  it("returns true when the viewport meets the breakpoint", () => {
    mockMatchMedia(true);
    const { result } = renderHook(() => useViewportAtLeast(1440));
    expect(result.current).toBe(true);
  });

  it("returns false below the breakpoint", () => {
    mockMatchMedia(false);
    const { result } = renderHook(() => useViewportAtLeast(1440));
    expect(result.current).toBe(false);
  });

  describe("listener lifecycle", () => {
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

    it("cleans up event listener on unmount", () => {
      const { unmount } = renderHook(() => useViewportAtLeast(1440));
      expect(mql.addEventListener).toHaveBeenCalledTimes(1);
      unmount();
      expect(mql.removeEventListener).toHaveBeenCalledTimes(1);
    });

    it("updates live when matched media changes", () => {
      mql.matches = false;
      const { result } = renderHook(() => useViewportAtLeast(1440));
      expect(result.current).toBe(false);

      act(() => {
        mql._setMatches(true);
      });

      expect(result.current).toBe(true);
    });
  });
});
