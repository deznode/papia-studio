// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { PolicyChip } from "../PolicyChip";

describe("PolicyChip", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it.each([
    ["must", "--success", "MUST"],
    ["should", "--warning", "SHOULD"],
    ["avoid", "--destructive", "AVOID"],
  ] as const)(
    "renders %s policy with %s token and label %s",
    (policy, token, label) => {
      const { container } = render(<PolicyChip policy={policy} />);
      const chip = container.firstElementChild as HTMLElement;
      expect(chip.getAttribute("data-policy")).toBe(policy);
      expect(chip.textContent).toBe(label);
      expect(chip.getAttribute("style")).toContain(token);
    }
  );

  it("size='sm' and size='lg' produce distinguishable rendered output", () => {
    const { container: smC } = render(<PolicyChip policy="must" size="sm" />);
    const { container: lgC } = render(<PolicyChip policy="must" size="lg" />);
    const sm = smC.firstElementChild as HTMLElement;
    const lg = lgC.firstElementChild as HTMLElement;
    expect(sm.className).not.toBe(lg.className);
    expect(sm.getAttribute("data-size")).toBe("sm");
    expect(lg.getAttribute("data-size")).toBe("lg");
  });

  it("default size is 'sm'", () => {
    const { container } = render(<PolicyChip policy="should" />);
    const chip = container.firstElementChild as HTMLElement;
    expect(chip.getAttribute("data-size")).toBe("sm");
  });

  it.each([
    ["must", "sm"],
    ["must", "lg"],
    ["should", "sm"],
    ["should", "lg"],
    ["avoid", "sm"],
    ["avoid", "lg"],
  ] as const)("snapshot — %s @ %s", (policy, size) => {
    const { asFragment } = render(<PolicyChip policy={policy} size={size} />);
    expect(asFragment()).toMatchSnapshot();
  });
});
