// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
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
});
