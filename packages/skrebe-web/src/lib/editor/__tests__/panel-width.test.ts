import { describe, it, expect } from "vitest";
import {
  PANEL_WIDTH_MIN,
  PANEL_WIDTH_MAX,
  PANEL_WIDTH_DEFAULT,
  clampPanelWidth,
  nextWidthFromDrag,
} from "@/lib/editor/panel-width";

describe("panel-width helpers", () => {
  it("exposes the spec clamp bounds and default", () => {
    expect(PANEL_WIDTH_MIN).toBe(280);
    expect(PANEL_WIDTH_MAX).toBe(480);
    expect(PANEL_WIDTH_DEFAULT).toBe(420);
  });

  it("clamps below min, above max, and passes valid through", () => {
    expect(clampPanelWidth(100)).toBe(280);
    expect(clampPanelWidth(999)).toBe(480);
    expect(clampPanelWidth(350)).toBe(350);
  });

  it("clamps non-finite input to the default", () => {
    expect(clampPanelWidth(Number.NaN)).toBe(420);
    expect(clampPanelWidth(Number.POSITIVE_INFINITY)).toBe(480);
  });

  it("grows width as the pointer moves LEFT (panel is on the right)", () => {
    expect(nextWidthFromDrag(420, 1000, 950)).toBe(470);
    expect(nextWidthFromDrag(420, 1000, 1040)).toBe(380);
  });

  it("clamps the drag result to bounds", () => {
    expect(nextWidthFromDrag(460, 1000, 900)).toBe(480);
    expect(nextWidthFromDrag(300, 1000, 1100)).toBe(280);
  });
});
