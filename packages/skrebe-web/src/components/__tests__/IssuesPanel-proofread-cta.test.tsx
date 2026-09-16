// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent } from "@testing-library/react";
import { renderIntl } from "@/test/intl";

import type { Annotation, CheckSummary } from "@papia/text-core";

import { IssuesPanel } from "../IssuesPanel";

/**
 * Spec 050 T-18 — covers the `onProofreadParagraph` opt-in. Only verifies
 * the CTA surfacing + forwarding; the bigger IssuesPanel surface is
 * exercised by the broader skrebe-web smoke tests.
 */

function annotation(id: string, start: number, message = "boom"): Annotation {
  return {
    id,
    type: "alupec",
    rule_id: "ALUPEC_CALQUE_MAS",
    message,
    severity: "warning",
    range: { side: "target", start, end: start + 5 },
    createdAt: new Date(0).toISOString(),
  };
}

const baseSummary: CheckSummary = {
  total: 1,
  errors: 0,
  warnings: 1,
  info: 0,
  annotations: [],
};

afterEach(cleanup);

describe("IssuesPanel — Spec 050 T-18 Proofread CTA", () => {
  it("does NOT render the proofread CTA when `onProofreadParagraph` is undefined", () => {
    const { queryByLabelText } = renderIntl(
      <IssuesPanel
        annotations={[annotation("a", 0)]}
        summary={baseSummary}
        isExpanded={true}
        onToggleExpanded={() => {}}
        onNavigateToIssue={() => {}}
        targetText="Mas kel kasa é grandi."
      />
    );
    expect(queryByLabelText("Proofread this paragraph")).toBeNull();
  });

  it("renders the CTA when `onProofreadParagraph` is provided", () => {
    const onProofreadParagraph = vi.fn();
    const { getByLabelText } = renderIntl(
      <IssuesPanel
        annotations={[annotation("a", 0)]}
        summary={baseSummary}
        isExpanded={true}
        onToggleExpanded={() => {}}
        onNavigateToIssue={() => {}}
        targetText="Mas kel kasa é grandi."
        onProofreadParagraph={onProofreadParagraph}
      />
    );
    expect(getByLabelText("Proofread this paragraph")).toBeTruthy();
  });

  it("clicking the CTA fires onProofreadParagraph with the annotation (not the row navigation)", () => {
    const onProofreadParagraph = vi.fn();
    const onNavigateToIssue = vi.fn();
    const ann = annotation("a", 12);
    const { getByLabelText } = renderIntl(
      <IssuesPanel
        annotations={[ann]}
        summary={baseSummary}
        isExpanded={true}
        onToggleExpanded={() => {}}
        onNavigateToIssue={onNavigateToIssue}
        targetText="Mas kel kasa é grandi."
        onProofreadParagraph={onProofreadParagraph}
      />
    );
    fireEvent.click(getByLabelText("Proofread this paragraph"));
    expect(onProofreadParagraph).toHaveBeenCalledWith(ann);
    // The CTA's stopPropagation prevents the row's navigation handler from firing.
    expect(onNavigateToIssue).not.toHaveBeenCalled();
  });
});
