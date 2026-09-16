// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { screen, fireEvent, cleanup } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import { PanelDock } from "@/components/PanelDock";

afterEach(cleanup);

describe("PanelDock", () => {
  it("collapses to width 0 with no handle when closed", () => {
    renderIntl(
      <PanelDock isOpen={false} width={420} onWidthChange={() => {}}>
        <div>panel body</div>
      </PanelDock>
    );
    const dock = screen.getByTestId("panel-dock");
    expect(dock.style.width).toBe("0px");
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("opens to the given width and shows the resize handle", () => {
    renderIntl(
      <PanelDock isOpen width={360} onWidthChange={() => {}}>
        <div>panel body</div>
      </PanelDock>
    );
    expect(screen.getByTestId("panel-dock").style.width).toBe("360px");
    expect(screen.getByRole("separator")).not.toBeNull();
  });

  it("commits a wider width on release when the handle is dragged left", () => {
    const onWidthChange = vi.fn();
    renderIntl(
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
    renderIntl(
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
    renderIntl(
      <PanelDock isOpen width={420} onWidthChange={() => {}}>
        <div>panel body</div>
      </PanelDock>
    );
    const handle = screen.getByRole("separator");
    expect(handle.getAttribute("aria-orientation")).toBe("vertical");
    expect(handle.getAttribute("aria-label")).toBe("Resize panel");
  });
});
