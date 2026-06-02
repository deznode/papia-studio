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

  it("opens at the requested snapTo position (spec 050 W5 T-26)", () => {
    const { container } = render(
      <BottomSheet open onClose={() => {}} snapTo={10}>
        <div>Content</div>
      </BottomSheet>
    );
    const dialog = container.querySelector(
      '[role="dialog"]'
    ) as HTMLDivElement | null;
    expect(dialog).toBeTruthy();
    expect(dialog!.style.top).toBe("10%");
  });

  it("animates to a new snapTo value while open", () => {
    const { container, rerender } = render(
      <BottomSheet open onClose={() => {}} snapTo={50}>
        <div>Content</div>
      </BottomSheet>
    );
    const dialog = container.querySelector(
      '[role="dialog"]'
    ) as HTMLDivElement | null;
    expect(dialog!.style.top).toBe("50%");
    rerender(
      <BottomSheet open onClose={() => {}} snapTo={10}>
        <div>Content</div>
      </BottomSheet>
    );
    const dialog2 = container.querySelector(
      '[role="dialog"]'
    ) as HTMLDivElement | null;
    expect(dialog2!.style.top).toBe("10%");
  });
});
