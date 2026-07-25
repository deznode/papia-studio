// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { usePanelWidth, PANEL_WIDTH_STORAGE_KEY } from "@/hooks/usePanelWidth";
import { PANEL_WIDTH_DEFAULT } from "@/lib/editor/panel-width";

describe("usePanelWidth", () => {
  beforeEach(() => localStorage.clear());

  it("starts at the default when storage is empty", () => {
    const { result } = renderHook(() => usePanelWidth());
    expect(result.current.width).toBe(PANEL_WIDTH_DEFAULT);
  });

  it("restores a previously persisted (clamped) width", () => {
    localStorage.setItem(PANEL_WIDTH_STORAGE_KEY, "350");
    const { result } = renderHook(() => usePanelWidth());
    expect(result.current.width).toBe(350);
  });

  it("ignores a corrupt stored value and uses the default", () => {
    localStorage.setItem(PANEL_WIDTH_STORAGE_KEY, "not-a-number");
    const { result } = renderHook(() => usePanelWidth());
    expect(result.current.width).toBe(PANEL_WIDTH_DEFAULT);
  });

  it("setWidth clamps and persists", () => {
    const { result } = renderHook(() => usePanelWidth());
    act(() => result.current.setWidth(999));
    expect(result.current.width).toBe(480);
    expect(localStorage.getItem(PANEL_WIDTH_STORAGE_KEY)).toBe("480");
  });
});
