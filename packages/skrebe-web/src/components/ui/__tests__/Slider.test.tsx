// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { Slider } from "../Slider";

describe("Slider", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders the numeric value beside the track", () => {
    const { getByText, getByRole } = render(
      <Slider
        value={75}
        min={75}
        max={100}
        step={5}
        onChange={() => {}}
        ariaLabel="Threshold"
        suffix="%"
      />
    );
    expect(getByRole("slider", { name: "Threshold" })).toBeTruthy();
    expect(getByText("75%")).toBeTruthy();
  });

  it("fires onChange with the parsed number", () => {
    const onChange = vi.fn();
    const { getByRole } = render(
      <Slider
        value={75}
        min={75}
        max={100}
        step={5}
        onChange={onChange}
        ariaLabel="Threshold"
      />
    );
    fireEvent.change(getByRole("slider", { name: "Threshold" }), {
      target: { value: "90" },
    });
    expect(onChange).toHaveBeenCalledWith(90);
  });
});
