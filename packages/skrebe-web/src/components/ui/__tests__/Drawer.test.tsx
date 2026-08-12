// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { Drawer, DRAWER_MS } from "../Drawer";
import { _resetLockCount } from "@/hooks/useBodyScrollLock";

// The drawer portals to `document.body`, so it lives outside `container` and
// is only reachable through screen/document queries.
describe("Drawer", () => {
  beforeEach(() => {
    cleanup();
    _resetLockCount();
  });
  it("renders nothing when open=false", () => {
    const { container } = render(
      <Drawer open={false} onClose={() => {}}>
        <div>Content</div>
      </Drawer>
    );
    expect(container.innerHTML).toBe("");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("portals to document.body, escaping any backdrop-filter ancestor", () => {
    // `backdrop-filter` establishes a containing block for fixed-position
    // descendants, so an in-place drawer inside the marketing header sized
    // itself to the header instead of the viewport. Rendering under `body` is
    // what prevents that; assert the parentage, not the CSS.
    const { container } = render(
      <Drawer open={true} onClose={() => {}}>
        <div>Content</div>
      </Drawer>
    );
    const overlay = screen.getByRole("dialog").parentElement!;
    expect(overlay.parentElement).toBe(document.body);
    expect(container.contains(overlay)).toBe(false);
  });

  it("renders children when open=true", () => {
    const { getByText } = render(
      <Drawer open={true} onClose={() => {}}>
        <div>Drawer Content</div>
      </Drawer>
    );
    expect(getByText("Drawer Content")).toBeTruthy();
  });

  it('has role="dialog" and aria-modal="true"', () => {
    render(
      <Drawer open={true} onClose={() => {}}>
        <div>Content</div>
      </Drawer>
    );
    expect(screen.getByRole("dialog").getAttribute("aria-modal")).toBe("true");
  });

  it("defaults its accessible name to Navigation", () => {
    render(
      <Drawer open={true} onClose={() => {}}>
        <div>Content</div>
      </Drawer>
    );
    // The editor's sidebar drawer relies on the default; changing it would
    // silently rename that dialog.
    expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe(
      "Navigation"
    );
  });

  it("takes an ariaLabel so locale-aware callers can translate it", () => {
    render(
      <Drawer open={true} onClose={() => {}} ariaLabel="Menu">
        <div>Content</div>
      </Drawer>
    );
    expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe("Menu");
  });

  it("calls onClose when backdrop is clicked", () => {
    const onClose = vi.fn();
    render(
      <Drawer open={true} onClose={onClose}>
        <div>Content</div>
      </Drawer>
    );
    // Backdrop is the sibling div carrying the blur.
    fireEvent.click(document.querySelector(".backdrop-blur-sm")!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("points the shared keyframes at the side it opens from", () => {
    const { rerender } = render(
      <Drawer open={true} onClose={() => {}} side="right">
        <div>Content</div>
      </Drawer>
    );
    // One pair of keyframes serves both sides; only the sign of the offset
    // differs, so that inline value is the whole direction contract.
    expect(
      screen.getByRole("dialog").style.getPropertyValue("--drawer-offset")
    ).toBe("100%");

    rerender(
      <Drawer open={true} onClose={() => {}} side="left">
        <div>Content</div>
      </Drawer>
    );
    expect(
      screen.getByRole("dialog").style.getPropertyValue("--drawer-offset")
    ).toBe("-100%");
  });

  it("stays mounted while closing, then unmounts", async () => {
    const { rerender } = render(
      <Drawer open={true} onClose={() => {}}>
        <div>Content</div>
      </Drawer>
    );
    expect(screen.getByRole("dialog").getAttribute("data-closing")).toBe(
      "false"
    );

    rerender(
      <Drawer open={false} onClose={() => {}}>
        <div>Content</div>
      </Drawer>
    );

    // Still there, running the reverse keyframes — this is the whole point of
    // the mount outliving `open`.
    expect(screen.getByRole("dialog").getAttribute("data-closing")).toBe(
      "true"
    );
    // ...and gone once they have played.
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), {
      timeout: 1000,
    });
  });

  it("survives a reopen mid-close", async () => {
    const { rerender } = render(
      <Drawer open={true} onClose={() => {}}>
        <div>Content</div>
      </Drawer>
    );
    const drawer = (open: boolean) => (
      <Drawer open={open} onClose={() => {}}>
        <div>Content</div>
      </Drawer>
    );

    rerender(drawer(false));
    rerender(drawer(true));

    // The pending unmount timer must have been cleared, or the drawer would
    // tear itself down a beat after the user reopened it.
    await new Promise((r) => setTimeout(r, DRAWER_MS + 50));
    expect(screen.getByRole("dialog").getAttribute("data-closing")).toBe(
      "false"
    );
  });

  it("calls onClose on Escape key", () => {
    const onClose = vi.fn();
    render(
      <Drawer open={true} onClose={onClose}>
        <div>Content</div>
      </Drawer>
    );
    // Dispatched at `document`, which is where a real keypress passes on its
    // way up from the focused element. (It used to be fired at `window` —
    // above `document`, so it never reached a document-level listener.)
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("returns focus to the trigger it was given", () => {
    const trigger = document.createElement("button");
    document.body.appendChild(trigger);
    const triggerRef = { current: trigger };

    render(
      <Drawer open={true} onClose={() => {}} triggerRef={triggerRef}>
        <div>Content</div>
      </Drawer>
    );
    fireEvent.keyDown(document, { key: "Escape" });

    // Without this, dismissing with the keyboard unmounts the focused node and
    // the tab order restarts at the top of the document.
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it("ignores an Escape a nested control already handled", () => {
    const onClose = vi.fn();
    render(
      <Drawer open={true} onClose={onClose}>
        <div>Content</div>
      </Drawer>
    );

    // `defaultPrevented` is read-only — it has to be produced by a real
    // `preventDefault()`. A capture-phase listener stands in for the nested
    // control (a combobox, a confirm dialog) that consumed the key first; the
    // event then reaches the drawer's own document listener already handled.
    const consume = (e: KeyboardEvent) => e.preventDefault();
    document.addEventListener("keydown", consume, true);
    fireEvent.keyDown(document.body, { key: "Escape", cancelable: true });
    document.removeEventListener("keydown", consume, true);

    expect(onClose).not.toHaveBeenCalled();
  });

  it("locks body scroll when open", () => {
    const { unmount } = render(
      <Drawer open={true} onClose={() => {}}>
        <div>Content</div>
      </Drawer>
    );
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe("");
  });
});
