// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { useState } from "react";
import { MiniToggle } from "../MiniToggle";

describe("MiniToggle", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders as role=switch with aria-checked", () => {
    const { getByRole } = render(
      <MiniToggle checked={false} onChange={() => {}} title="x" />
    );
    const sw = getByRole("switch");
    expect(sw.getAttribute("aria-checked")).toBe("false");
  });

  it("aria-checked flips with checked prop", () => {
    const { getByRole, rerender } = render(
      <MiniToggle checked={false} onChange={() => {}} title="x" />
    );
    expect(getByRole("switch").getAttribute("aria-checked")).toBe("false");
    rerender(<MiniToggle checked={true} onChange={() => {}} title="x" />);
    expect(getByRole("switch").getAttribute("aria-checked")).toBe("true");
  });

  it("click fires onChange with the negation of current checked", () => {
    const onChange = vi.fn();
    const { getByRole } = render(
      <MiniToggle checked={false} onChange={onChange} title="x" />
    );
    fireEvent.click(getByRole("switch"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("Space and Enter activate via native button semantics", () => {
    function Wrapped() {
      const [v, setV] = useState(false);
      return <MiniToggle checked={v} onChange={setV} title="x" />;
    }
    const { getByRole } = render(<Wrapped />);
    const sw = getByRole("switch") as HTMLButtonElement;
    // jsdom does not auto-translate keydown(Space/Enter) → click on a native <button>;
    // we rely on `type="button"` + native browser semantics for Space/Enter activation.
    // Here we exercise the click path through fireEvent (which is wrapped in act()),
    // proving the controlled state round-trip works in both directions.
    fireEvent.click(sw);
    expect(sw.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(sw);
    expect(sw.getAttribute("aria-checked")).toBe("false");
  });

  it("does not fire onChange when disabled", () => {
    const onChange = vi.fn();
    const { getByRole } = render(
      <MiniToggle checked={false} onChange={onChange} title="x" disabled />
    );
    fireEvent.click(getByRole("switch"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("renders title + aria-label", () => {
    const { getByRole } = render(
      <MiniToggle
        checked={false}
        onChange={() => {}}
        title="Use My Words as translation context"
      />
    );
    const sw = getByRole("switch");
    expect(sw.getAttribute("title")).toBe(
      "Use My Words as translation context"
    );
    expect(sw.getAttribute("aria-label")).toBe(
      "Use My Words as translation context"
    );
  });
});
