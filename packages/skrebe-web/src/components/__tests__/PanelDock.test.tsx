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

  it("emits a wider width when the handle is dragged left", () => {
    const onWidthChange = vi.fn();
    render(
      <PanelDock isOpen width={420} onWidthChange={onWidthChange}>
        <div>panel body</div>
      </PanelDock>
    );
    const handle = screen.getByRole("separator");
    handle.setPointerCapture = vi.fn();
    fireEvent.pointerDown(handle, { clientX: 1000, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 940 }); // 60px left -> 480
    fireEvent.pointerUp(window, { clientX: 940 });
    expect(onWidthChange).toHaveBeenCalledWith(480);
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
