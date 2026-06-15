// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { PanelDock } from "@/components/PanelDock";

afterEach(cleanup);

describe("PanelDock", () => {
  it("collapses to width 0 with no handle when closed", () => {
    render(
      <PanelDock isOpen={false} width={420} onWidthChange={() => {}}>
        <div>panel body</div>
      </PanelDock>
    );
    const dock = screen.getByTestId("panel-dock");
    expect(dock.style.width).toBe("0px");
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("opens to the given width and shows the resize handle", () => {
    render(
      <PanelDock isOpen width={360} onWidthChange={() => {}}>
        <div>panel body</div>
      </PanelDock>
    );
    expect(screen.getByTestId("panel-dock").style.width).toBe("360px");
    expect(screen.getByRole("separator")).not.toBeNull();
  });

  it("commits a wider width on release when the handle is dragged left", () => {
    const onWidthChange = vi.fn();
    render(
      <PanelDock isOpen width={420} onWidthChange={onWidthChange}>
        <div>panel body</div>
      </PanelDock>
    );
    // Pointer capture routes move/up back to the handle — no window listeners.
    const handle = screen.getByRole("separator");
    handle.setPointerCapture = vi.fn();
    fireEvent.pointerDown(handle, { clientX: 1000, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 940 }); // 60px left -> 480
    expect(onWidthChange).not.toHaveBeenCalled(); // deferred until release
    fireEvent.pointerUp(handle, { clientX: 940 });
    expect(onWidthChange).toHaveBeenCalledTimes(1);
    expect(onWidthChange).toHaveBeenCalledWith(480);
  });

  it("reverts to the start width on pointercancel (aborted gesture)", () => {
    const onWidthChange = vi.fn();
    render(
      <PanelDock isOpen width={420} onWidthChange={onWidthChange}>
        <div>panel body</div>
      </PanelDock>
    );
    const handle = screen.getByRole("separator");
    handle.setPointerCapture = vi.fn();
    fireEvent.pointerDown(handle, { clientX: 1000, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 940 });
    // A cancel with clientX=0 must NOT persist clamp(420 + 1000) = 480.
    fireEvent.pointerCancel(handle, { clientX: 0 });
    expect(onWidthChange).toHaveBeenCalledTimes(1);
    expect(onWidthChange).toHaveBeenCalledWith(420);
  });

  it("exposes accessible orientation/label on the handle", () => {
    render(
      <PanelDock isOpen width={420} onWidthChange={() => {}}>
        <div>panel body</div>
      </PanelDock>
    );
    const handle = screen.getByRole("separator");
    expect(handle.getAttribute("aria-orientation")).toBe("vertical");
    expect(handle.getAttribute("aria-label")).toBe("Resize panel");
  });
});

describe("PanelDock split button", () => {
  const base = { isOpen: true, width: 420, onWidthChange: vi.fn() };

  it("is hidden when canSplit is false", () => {
    render(
      <PanelDock
        {...base}
        canSplit={false}
        isSplitOpen={false}
        onToggleSplit={vi.fn()}
      >
        <div>panel</div>
      </PanelDock>
    );
    expect(
      screen.queryByRole("button", { name: /open a panel beside/i })
    ).toBeNull();
  });

  it("renders and fires onToggleSplit when canSplit is true", () => {
    const onToggleSplit = vi.fn();
    render(
      <PanelDock
        {...base}
        canSplit
        isSplitOpen={false}
        onToggleSplit={onToggleSplit}
      >
        <div>panel</div>
      </PanelDock>
    );
    const btn = screen.getByRole("button", { name: /open a panel beside/i });
    fireEvent.click(btn);
    expect(onToggleSplit).toHaveBeenCalledTimes(1);
  });

  it("marks the split button pressed when a secondary is open", () => {
    render(
      <PanelDock {...base} canSplit isSplitOpen onToggleSplit={vi.fn()}>
        <div>panel</div>
      </PanelDock>
    );
    expect(
      screen
        .getByRole("button", { name: /open a panel beside/i })
        .getAttribute("aria-pressed")
    ).toBe("true");
  });

  it("never renders the split button when the dock is closed", () => {
    render(
      <PanelDock
        {...base}
        isOpen={false}
        canSplit
        isSplitOpen={false}
        onToggleSplit={vi.fn()}
      >
        <div>panel</div>
      </PanelDock>
    );
    expect(
      screen.queryByRole("button", { name: /open a panel beside/i })
    ).toBeNull();
  });
});
