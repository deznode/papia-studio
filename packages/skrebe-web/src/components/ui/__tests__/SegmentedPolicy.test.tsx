// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { SegmentedPolicy, POLICY_VAR } from "../SegmentedPolicy";

describe("SegmentedPolicy", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders the default four-policy group with the active aria-pressed pill", () => {
    const { getByRole } = render(
      <SegmentedPolicy value="should" onChange={() => {}} />
    );
    const group = getByRole("group", { name: "Policy" });
    const buttons = Array.from(group.querySelectorAll("button"));
    // spec 056: `prefer` joins the default control (must · should · avoid · prefer).
    expect(buttons.map((b) => b.textContent?.trim())).toEqual([
      "must",
      "should",
      "avoid",
      "prefer",
    ]);
    expect(buttons[1]?.getAttribute("aria-pressed")).toBe("true");
    expect(buttons[0]?.getAttribute("aria-pressed")).toBe("false");
  });

  it("clicking a non-active pill fires onChange with that policy", () => {
    const onChange = vi.fn();
    const { getByRole } = render(
      <SegmentedPolicy value="must" onChange={onChange} />
    );
    fireEvent.click(getByRole("button", { name: /avoid/i }));
    expect(onChange).toHaveBeenCalledWith("avoid");
  });

  it("active pill carries the policy CSS var tint", () => {
    const { getByRole } = render(
      <SegmentedPolicy value="avoid" onChange={() => {}} />
    );
    const avoid = getByRole("button", { name: /avoid/i }) as HTMLButtonElement;
    // Inline style mirrors the POLICY_VAR token map
    expect(avoid.style.background).toContain(POLICY_VAR.avoid);
    expect(avoid.style.color).toContain(POLICY_VAR.avoid);
  });

  it("accepts a custom policies subset and arity", () => {
    const { getByRole } = render(
      <SegmentedPolicy
        value="must"
        onChange={() => {}}
        policies={["must", "avoid"]}
      />
    );
    const group = getByRole("group", { name: "Policy" });
    const buttons = Array.from(group.querySelectorAll("button"));
    expect(buttons).toHaveLength(2);
    expect(buttons.map((b) => b.textContent?.trim())).toEqual([
      "must",
      "avoid",
    ]);
  });

  it("group element switches to grid-cols-{n} w-full on mobile, inline-flex on md+", () => {
    const { getByRole } = render(
      <SegmentedPolicy value="must" onChange={() => {}} />
    );
    const group = getByRole("group", { name: "Policy" });
    // Mobile grid layout (default is now 4 policies — spec 056).
    expect(group.className).toContain("grid-cols-4");
    expect(group.className).toContain("w-full");
    // Desktop swap
    expect(group.className).toContain("md:inline-flex");
  });

  it("dot indicator is filled with the token color when active", () => {
    const { getByRole } = render(
      <SegmentedPolicy value="must" onChange={() => {}} />
    );
    const must = getByRole("button", { name: /must/i });
    const dot = must.querySelector("span[aria-hidden]") as HTMLSpanElement;
    expect(dot.style.background).toContain(POLICY_VAR.must);
  });
});
