// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { Segmented } from "../Segmented";

const OPTIONS = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
] as const;

describe("Segmented", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders one button per option and marks the active one", () => {
    const { getByRole } = render(
      <Segmented
        options={OPTIONS}
        value="a"
        onChange={() => {}}
        ariaLabel="Test"
      />
    );
    const group = getByRole("radiogroup", { name: "Test" });
    const buttons = Array.from(group.querySelectorAll("button"));
    expect(buttons.map((b) => b.textContent?.trim())).toEqual([
      "Alpha",
      "Beta",
    ]);
    expect(buttons[0]?.getAttribute("aria-checked")).toBe("true");
    expect(buttons[1]?.getAttribute("aria-checked")).toBe("false");
  });

  it("fires onChange with the value when an inactive segment is clicked", () => {
    const onChange = vi.fn();
    const { getByRole } = render(
      <Segmented
        options={OPTIONS}
        value="a"
        onChange={onChange}
        ariaLabel="Test"
      />
    );
    fireEvent.click(getByRole("radio", { name: "Beta" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("stretches to full width when fullWidth is set", () => {
    const { getByRole } = render(
      <Segmented
        options={OPTIONS}
        value="a"
        onChange={() => {}}
        ariaLabel="Test"
        fullWidth
      />
    );
    expect(getByRole("radiogroup", { name: "Test" }).className).toContain(
      "w-full"
    );
  });
});
