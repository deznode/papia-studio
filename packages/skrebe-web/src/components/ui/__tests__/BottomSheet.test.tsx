// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { BottomSheet } from "../BottomSheet";

describe("BottomSheet", () => {
  it("renders nothing when open=false", () => {
    const { container } = render(
      <BottomSheet open={false} onClose={() => {}}>
        <div>Content</div>
      </BottomSheet>
    );
    expect(container.innerHTML).toBe("");
  });

  it("renders children when open=true", () => {
    const { getByText } = render(
      <BottomSheet open={true} onClose={() => {}}>
        <div>Sheet Content</div>
      </BottomSheet>
    );
    expect(getByText("Sheet Content")).toBeTruthy();
  });

  it('has role="dialog" and aria-modal="true"', () => {
    const { container } = render(
      <BottomSheet open={true} onClose={() => {}}>
        <div>Content</div>
      </BottomSheet>
    );
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog!.getAttribute("aria-modal")).toBe("true");
  });

  it("renders title when provided", () => {
    const { getByText } = render(
      <BottomSheet open={true} onClose={() => {}} title="Test Title">
        <div>Content</div>
      </BottomSheet>
    );
    expect(getByText("Test Title")).toBeTruthy();
  });

  it("calls onClose when backdrop is clicked", () => {
    const onClose = vi.fn();
    const { container } = render(
      <BottomSheet open={true} onClose={onClose}>
        <div>Content</div>
      </BottomSheet>
    );
    const backdrop = container.querySelector(".backdrop-blur-sm");
    fireEvent.click(backdrop!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls onClose on Escape key", () => {
    const onClose = vi.fn();
    render(
      <BottomSheet open={true} onClose={onClose}>
        <div>Content</div>
      </BottomSheet>
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("has flex content area for panel layout", () => {
    const { container } = render(
      <BottomSheet open={true} onClose={() => {}}>
        <div>Content</div>
      </BottomSheet>
    );
    const contentArea = container.querySelector(
      ".overflow-hidden.flex.flex-col"
    );
    expect(contentArea).toBeTruthy();
  });
});
