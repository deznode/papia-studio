// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent } from "@testing-library/react";
import { SegmentedPolicy, POLICY_VAR } from "../SegmentedPolicy";
import { CATALOGS, renderIntl } from "@/test/intl";

const POLICY = CATALOGS.en.glossaryPolicy;

describe("SegmentedPolicy", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders the default four-policy group with the active aria-pressed pill", () => {
    const { getByRole } = renderIntl(
      <SegmentedPolicy value="should" onChange={() => {}} />
    );
    const group = getByRole("group", { name: POLICY.groupLabel });
    const buttons = Array.from(group.querySelectorAll("button"));
    // spec 056: `prefer` joins the default control (must · should · avoid · prefer).
    // Spec 070: the pills print the catalog label, not the raw policy id that
    // CSS `capitalize` used to dress up — same pixels in English, and a real
    // word in Kriolu.
    expect(buttons.map((b) => b.textContent?.trim())).toEqual([
      POLICY.must,
      POLICY.should,
      POLICY.avoid,
      POLICY.prefer,
    ]);
    expect(buttons[1]?.getAttribute("aria-pressed")).toBe("true");
    expect(buttons[0]?.getAttribute("aria-pressed")).toBe("false");
  });

  it("clicking a non-active pill fires onChange with that policy", () => {
    const onChange = vi.fn();
    const { getByRole } = renderIntl(
      <SegmentedPolicy value="must" onChange={onChange} />
    );
    fireEvent.click(getByRole("button", { name: /avoid/i }));
    expect(onChange).toHaveBeenCalledWith("avoid");
  });

  it("active pill carries the policy CSS var tint", () => {
    const { getByRole } = renderIntl(
      <SegmentedPolicy value="avoid" onChange={() => {}} />
    );
    const avoid = getByRole("button", { name: /avoid/i }) as HTMLButtonElement;
    // Inline style mirrors the POLICY_VAR token map
    expect(avoid.style.background).toContain(POLICY_VAR.avoid);
    expect(avoid.style.color).toContain(POLICY_VAR.avoid);
  });

  it("accepts a custom policies subset and arity", () => {
    const { getByRole } = renderIntl(
      <SegmentedPolicy
        value="must"
        onChange={() => {}}
        policies={["must", "avoid"]}
      />
    );
    const group = getByRole("group", { name: POLICY.groupLabel });
    const buttons = Array.from(group.querySelectorAll("button"));
    expect(buttons).toHaveLength(2);
    expect(buttons.map((b) => b.textContent?.trim())).toEqual([
      POLICY.must,
      POLICY.avoid,
    ]);
  });

  it("group element switches to grid-cols-{n} w-full on mobile, inline-flex on md+", () => {
    const { getByRole } = renderIntl(
      <SegmentedPolicy value="must" onChange={() => {}} />
    );
    const group = getByRole("group", { name: POLICY.groupLabel });
    // Mobile grid layout (default is now 4 policies — spec 056).
    expect(group.className).toContain("grid-cols-4");
    expect(group.className).toContain("w-full");
    // Desktop swap
    expect(group.className).toContain("md:inline-flex");
  });

  it("dot indicator is filled with the token color when active", () => {
    const { getByRole } = renderIntl(
      <SegmentedPolicy value="must" onChange={() => {}} />
    );
    const must = getByRole("button", { name: /must/i });
    const dot = must.querySelector("span[aria-hidden]") as HTMLSpanElement;
    expect(dot.style.background).toContain(POLICY_VAR.must);
  });

  it("renders the ruled Kriolu policy words under kea", () => {
    const { getByRole } = renderIntl(
      <SegmentedPolicy value="must" onChange={() => {}} />,
      "kea"
    );
    const kea = CATALOGS.kea.glossaryPolicy;
    const group = getByRole("group", { name: kea.groupLabel });
    const buttons = Array.from(group.querySelectorAll("button"));
    expect(buttons.map((b) => b.textContent?.trim())).toEqual([
      kea.must,
      kea.should,
      kea.avoid,
      kea.prefer,
    ]);
  });
});
