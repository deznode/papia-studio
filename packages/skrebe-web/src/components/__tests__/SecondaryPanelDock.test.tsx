// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SecondaryPanelDock } from "@/components/SecondaryPanelDock";

describe("SecondaryPanelDock", () => {
  it("renders its children inside a fixed-320 bordered column", () => {
    render(
      <SecondaryPanelDock>
        <div>secondary content</div>
      </SecondaryPanelDock>
    );
    const dock = screen.getByTestId("secondary-panel-dock");
    expect(dock.style.width).toBe("320px");
    expect(dock.className).toContain("border-l");
    expect(screen.getByText("secondary content")).toBeTruthy();
  });
});
