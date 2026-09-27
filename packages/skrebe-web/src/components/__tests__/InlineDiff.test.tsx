// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup } from "@testing-library/react";

import { InlineDiff } from "../InlineDiff";
import type { DiffSegment } from "@papia/skrebe-editor";
import { renderIntl } from "@/test/intl";

afterEach(cleanup);

/**
 * Spec 050 refactor W2 — InlineDiff segment treatment.
 *
 * The proofread proposal card relies on `<del>` + `<ins>` being visually
 * separable when they sit next to each other. Refactor W2 applies a 2px
 * left margin to `<ins>` so a delete-then-insert pair (the common diff
 * shape) breathes.
 */
describe("InlineDiff (refactor W2 segment spacing)", () => {
  it("renders `del` and `ins` with token-driven oklch backgrounds", () => {
    const segments: DiffSegment[] = [
      [0, "Hello "],
      [-1, "world"],
      [1, "everyone"],
    ];
    const { getByTestId } = renderIntl(<InlineDiff segments={segments} />);

    const del = getByTestId("inline-diff-del");
    const ins = getByTestId("inline-diff-ins");

    expect(del.style.background).toMatch(/oklch.+--destructive.+0\.12/);
    expect(ins.style.background).toMatch(/oklch.+--success.+0\.16/);
    expect(del.style.borderRadius).toBe("4px");
    expect(ins.style.borderRadius).toBe("4px");
  });

  it("gives `ins` a 2px left margin so adjacent del+ins pairs are separable", () => {
    const segments: DiffSegment[] = [
      [-1, "Mas"],
      [1, "Ma"],
    ];
    const { getByTestId } = renderIntl(<InlineDiff segments={segments} />);

    const ins = getByTestId("inline-diff-ins");
    expect(ins.style.marginLeft).toBe("2px");
  });

  it("renders the no-changes empty state for an all-equal segment set", () => {
    const segments: DiffSegment[] = [[0, "Same text both sides"]];
    const { getByText } = renderIntl(<InlineDiff segments={segments} />);
    expect(getByText("No changes")).toBeTruthy();
  });
});
