// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { Modal } from "../Modal";

describe("Modal", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  describe("open prop", () => {
    it("renders nothing when open=false", () => {
      const { container } = render(
        <Modal open={false} onClose={() => {}}>
          <div>Hidden</div>
        </Modal>
      );
      expect(container.innerHTML).toBe("");
    });

    it("renders dialog when open=true", () => {
      const { getByRole, getByText } = render(
        <Modal open={true} onClose={() => {}}>
          <div>Visible</div>
        </Modal>
      );
      expect(getByRole("dialog")).toBeTruthy();
      expect(getByText("Visible")).toBeTruthy();
    });
  });

  describe("ARIA contract", () => {
    it('has role="dialog" + aria-modal="true"', () => {
      const { getByRole } = render(
        <Modal open={true} onClose={() => {}}>
          <span>x</span>
        </Modal>
      );
      const dialog = getByRole("dialog");
      expect(dialog.getAttribute("aria-modal")).toBe("true");
    });

    it("plumbs labelledBy + describedBy through", () => {
      const { getByRole } = render(
        <Modal open={true} onClose={() => {}} labelledBy="t" describedBy="d">
          <span>x</span>
        </Modal>
      );
      const dialog = getByRole("dialog");
      expect(dialog.getAttribute("aria-labelledby")).toBe("t");
      expect(dialog.getAttribute("aria-describedby")).toBe("d");
    });
  });

  describe("close behaviors", () => {
    it("clicking the backdrop calls onClose", () => {
      const onClose = vi.fn();
      const { container } = render(
        <Modal open={true} onClose={onClose}>
          <button>inside</button>
        </Modal>
      );
      const backdrop = container.querySelector('[aria-hidden="true"]');
      expect(backdrop).toBeTruthy();
      fireEvent.click(backdrop!);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("Escape key calls onClose", () => {
      const onClose = vi.fn();
      render(
        <Modal open={true} onClose={onClose}>
          <span>x</span>
        </Modal>
      );
      fireEvent.keyDown(window, { key: "Escape" });
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("Escape key is a no-op when open=false (no leaked listener)", () => {
      const onClose = vi.fn();
      const { rerender } = render(
        <Modal open={true} onClose={onClose}>
          <span>x</span>
        </Modal>
      );
      rerender(
        <Modal open={false} onClose={onClose}>
          <span>x</span>
        </Modal>
      );
      fireEvent.keyDown(window, { key: "Escape" });
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  describe("focus management", () => {
    it("focuses the first focusable child on open", () => {
      const { getByText } = render(
        <Modal open={true} onClose={() => {}}>
          <button>first</button>
          <button>second</button>
        </Modal>
      );
      expect(document.activeElement).toBe(getByText("first"));
    });

    it("falls back to focusing the dialog when no focusable children", () => {
      const { getByRole } = render(
        <Modal open={true} onClose={() => {}}>
          <span>no focusable</span>
        </Modal>
      );
      expect(document.activeElement).toBe(getByRole("dialog"));
    });

    it("restores focus to the previously focused element on close", () => {
      const trigger = document.createElement("button");
      trigger.textContent = "trigger";
      document.body.appendChild(trigger);
      trigger.focus();
      expect(document.activeElement).toBe(trigger);

      const { rerender } = render(
        <Modal open={true} onClose={() => {}}>
          <button>inside</button>
        </Modal>
      );
      // Open: focus moved into the dialog.
      expect(document.activeElement).not.toBe(trigger);

      rerender(
        <Modal open={false} onClose={() => {}}>
          <button>inside</button>
        </Modal>
      );
      expect(document.activeElement).toBe(trigger);
    });
  });

  describe("focus trap", () => {
    it("Shift+Tab on the first element wraps to the last", () => {
      const { getByText, getByRole } = render(
        <Modal open={true} onClose={() => {}}>
          <button>first</button>
          <button>second</button>
          <button>third</button>
        </Modal>
      );
      const first = getByText("first") as HTMLButtonElement;
      const last = getByText("third") as HTMLButtonElement;
      first.focus();
      fireEvent.keyDown(getByRole("dialog"), { key: "Tab", shiftKey: true });
      expect(document.activeElement).toBe(last);
    });

    it("Tab on the last element wraps to the first", () => {
      const { getByText, getByRole } = render(
        <Modal open={true} onClose={() => {}}>
          <button>first</button>
          <button>second</button>
          <button>third</button>
        </Modal>
      );
      const first = getByText("first") as HTMLButtonElement;
      const last = getByText("third") as HTMLButtonElement;
      last.focus();
      fireEvent.keyDown(getByRole("dialog"), { key: "Tab" });
      expect(document.activeElement).toBe(first);
    });
  });

  describe("variant", () => {
    it("variant='fullscreen' applies the fullscreen layout class", () => {
      const { container } = render(
        <Modal open={true} onClose={() => {}} variant="fullscreen">
          <span>x</span>
        </Modal>
      );
      const outer = container.firstElementChild as HTMLElement;
      expect(outer.className).not.toContain("items-center");
    });

    it("default variant centers the card", () => {
      const { container } = render(
        <Modal open={true} onClose={() => {}}>
          <span>x</span>
        </Modal>
      );
      const outer = container.firstElementChild as HTMLElement;
      expect(outer.className).toContain("items-center");
      expect(outer.className).toContain("justify-center");
    });
  });
});
