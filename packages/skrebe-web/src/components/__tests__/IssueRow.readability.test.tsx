// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent } from "@testing-library/react";
import { renderIntl } from "@/test/intl";

import type { Annotation } from "@papia/text-core";

import { IssueRow } from "../IssueRow";

/**
 * Spec 065 FR-003 / finding `P1-2` — a finding you can actually read.
 *
 * The row truncates by design (the panel is narrow), so the full text has to be
 * reachable two ways: `title` for pointer users, expansion for everyone else.
 * Expansion used to be gated on the finding having *suggestions*, which meant
 * the findings with the most prose were the ones that wouldn't open.
 */

const LONG_MESSAGE =
  "`e`/`é` is the copula 'is' in Kriolu — use `ku` (NP) or `y`/`i` (clausal) for 'and'.";

function annotation(message = LONG_MESSAGE): Annotation {
  return {
    id: "a1",
    type: "alupec",
    rule_id: "ALUPEC_AND_COPULA",
    message,
    severity: "warning",
    range: { side: "target", start: 0, end: 5 },
    createdAt: new Date(0).toISOString(),
  };
}

afterEach(cleanup);

describe("IssueRow — readability (spec 065 FR-003)", () => {
  it("exposes the full message via title on the truncated line", () => {
    const { getByText } = renderIntl(
      <IssueRow annotation={annotation()} onClick={vi.fn()} />
    );
    expect(getByText(LONG_MESSAGE).getAttribute("title")).toBe(LONG_MESSAGE);
  });

  it("exposes the rule name via title too", () => {
    // `formatRuleId` strips the ALUPEC_ prefix and title-cases the rest.
    const { getByText } = renderIntl(
      <IssueRow annotation={annotation()} onClick={vi.fn()} />
    );
    const ruleLine = getByText("And Copula");
    expect(ruleLine.getAttribute("title")).toBe("And Copula");
  });

  it("offers expansion even with no candidates and no AI affordance", () => {
    // The regression this locks: `hasExpansion` was
    // `candidates.length > 0 || (!hasFetchedAI && onRequestAI)`, so a
    // candidate-less finding on an already-fetched row had no chevron at all.
    const { getByLabelText } = renderIntl(
      <IssueRow
        annotation={annotation()}
        onClick={vi.fn()}
        candidates={[]}
        hasFetchedAI
      />
    );
    expect(getByLabelText("Expand finding")).toBeTruthy();
  });

  it("renders the untruncated message when expanded", () => {
    const { getByLabelText, getAllByText } = renderIntl(
      <IssueRow
        annotation={annotation()}
        onClick={vi.fn()}
        candidates={[]}
        hasFetchedAI
      />
    );
    expect(getAllByText(LONG_MESSAGE)).toHaveLength(1);

    fireEvent.click(getByLabelText("Expand finding"));

    // Two now: the truncated row line and the full expanded copy.
    expect(getAllByText(LONG_MESSAGE)).toHaveLength(2);
    expect(getByLabelText("Collapse finding")).toBeTruthy();
  });

  it("does not fire row navigation when the chevron is clicked", () => {
    const onClick = vi.fn();
    const { getByLabelText } = renderIntl(
      <IssueRow annotation={annotation()} onClick={onClick} />
    );
    fireEvent.click(getByLabelText("Expand finding"));
    expect(onClick).not.toHaveBeenCalled();
  });

  it("reports expansion state to assistive tech", () => {
    const { getByLabelText } = renderIntl(
      <IssueRow annotation={annotation()} onClick={vi.fn()} />
    );
    const chevron = getByLabelText("Expand finding");
    expect(chevron.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(chevron);
    expect(
      getByLabelText("Collapse finding").getAttribute("aria-expanded")
    ).toBe("true");
  });
});
