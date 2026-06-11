// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { SettingsSelectSheet } from "../SettingsSelectSheet";

const OPTIONS = [
  { value: "x", label: "Ex" },
  { value: "y", label: "Why" },
];

describe("SettingsSelectSheet", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders options and marks the selected one with aria-selected", () => {
    const { getByRole } = render(
      <SettingsSelectSheet
        open
        title="Pick"
        options={OPTIONS}
        value="y"
        onSelect={() => {}}
        onClose={() => {}}
      />
    );
    expect(
      getByRole("option", { name: /Why/ }).getAttribute("aria-selected")
    ).toBe("true");
    expect(
      getByRole("option", { name: /Ex/ }).getAttribute("aria-selected")
    ).toBe("false");
  });

  it("calls onSelect then onClose when an option is tapped", () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    const { getByRole } = render(
      <SettingsSelectSheet
        open
        title="Pick"
        options={OPTIONS}
        value="y"
        onSelect={onSelect}
        onClose={onClose}
      />
    );
    fireEvent.click(getByRole("option", { name: /Ex/ }));
    expect(onSelect).toHaveBeenCalledWith("x");
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose when Escape is pressed", () => {
    const onClose = vi.fn();
    render(
      <SettingsSelectSheet
        open
        title="Pick"
        options={OPTIONS}
        value="y"
        onSelect={() => {}}
        onClose={onClose}
      />
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("renders nothing when closed", () => {
    const { container } = render(
      <SettingsSelectSheet
        open={false}
        title="Pick"
        options={OPTIONS}
        value="y"
        onSelect={() => {}}
        onClose={() => {}}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});
