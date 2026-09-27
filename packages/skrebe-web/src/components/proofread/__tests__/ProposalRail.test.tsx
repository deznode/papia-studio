// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent } from "@testing-library/react";

import { ProposalRail } from "../ProposalRail";
import type {
  ProofreadProposal,
  ProofreadProposalStatus,
} from "@/lib/proofread/types";
import { renderIntl } from "@/test/intl";

function proposal(
  id: string,
  category: ProofreadProposal["categories"][number] = "orthography"
): ProofreadProposal {
  return {
    paragraphId: id,
    before: `${id}-before`,
    after: `${id}-after`,
    rationale: `${id} rationale`,
    categories: [category],
    ruleIds: [],
  };
}

const noStatus = () => null as ProofreadProposalStatus | null;

afterEach(cleanup);

describe("ProposalRail", () => {
  it("renders the proofread eyebrow, count pill, and header actions", () => {
    const { getByText, getByLabelText } = renderIntl(
      <ProposalRail
        proposals={[proposal("a:0"), proposal("b:10")]}
        anchors={{ "a:0": "#1", "b:10": "#2" }}
        getStatus={noStatus}
        onClose={() => {}}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
      />
    );
    expect(getByText("Proofread")).toBeTruthy();
    expect(getByLabelText("2 proposals")).toBeTruthy();
    expect(getByText("Accept all")).toBeTruthy();
    expect(getByText("Reject all")).toBeTruthy();
    expect(getByLabelText("Close proofread rail (Esc)")).toBeTruthy();
  });

  it("renders one card per proposal in the order given", () => {
    const { getAllByRole } = renderIntl(
      <ProposalRail
        proposals={[proposal("a:0"), proposal("b:10"), proposal("c:20")]}
        anchors={{ "a:0": "#1", "b:10": "#2", "c:20": "#3" }}
        getStatus={noStatus}
        onClose={() => {}}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
      />
    );
    const articles = getAllByRole("article");
    expect(articles).toHaveLength(3);
    expect(articles[0]?.getAttribute("aria-label")).toBe("Proposal #1");
    expect(articles[1]?.getAttribute("aria-label")).toBe("Proposal #2");
    expect(articles[2]?.getAttribute("aria-label")).toBe("Proposal #3");
  });

  it("Accept all button fires onAcceptAll", () => {
    const onAcceptAll = vi.fn();
    const { getByText } = renderIntl(
      <ProposalRail
        proposals={[proposal("a:0")]}
        anchors={{ "a:0": "#1" }}
        getStatus={noStatus}
        onClose={() => {}}
        onAcceptAll={onAcceptAll}
        onRejectAll={() => {}}
      />
    );
    fireEvent.click(getByText("Accept all"));
    expect(onAcceptAll).toHaveBeenCalledTimes(1);
  });

  it("Reject all opens a ConfirmDialog; onRejectAll fires only on confirm", () => {
    const onRejectAll = vi.fn();
    const { getByText, getAllByText, queryByText } = renderIntl(
      <ProposalRail
        proposals={[proposal("a:0")]}
        anchors={{ "a:0": "#1" }}
        getStatus={noStatus}
        onClose={() => {}}
        onAcceptAll={() => {}}
        onRejectAll={onRejectAll}
      />
    );
    fireEvent.click(getByText("Reject all"));
    // Confirm dialog appears with destructive variant.
    expect(getByText("Reject all proposals?")).toBeTruthy();
    expect(onRejectAll).not.toHaveBeenCalled();

    // Cancel out — handler still hasn't fired.
    fireEvent.click(getByText("Cancel"));
    expect(queryByText("Reject all proposals?")).toBeNull();
    expect(onRejectAll).not.toHaveBeenCalled();

    // Open + confirm — handler fires once.
    fireEvent.click(getByText("Reject all"));
    // The Confirm button inside the dialog matches the header's "Reject all"
    // text; getAllByText returns both, and the dialog's confirm is the last.
    const rejectButtons = getAllByText("Reject all");
    const dialogConfirm = rejectButtons[rejectButtons.length - 1];
    if (!dialogConfirm) throw new Error("expected dialog confirm button");
    fireEvent.click(dialogConfirm);
    expect(onRejectAll).toHaveBeenCalledTimes(1);
  });

  it("Close button fires onClose", () => {
    const onClose = vi.fn();
    const { getByLabelText } = renderIntl(
      <ProposalRail
        proposals={[]}
        anchors={{}}
        getStatus={noStatus}
        onClose={onClose}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
      />
    );
    fireEvent.click(getByLabelText("Close proofread rail (Esc)"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders the empty state when no proposals + hides the bulk-action toolbar", () => {
    // PR #123 follow-up: bulk Accept all / Reject all moved out of the header
    // into a secondary toolbar row that only mounts when visibleCount > 0.
    // Empty-state docked rail at 320px doesn't waste real estate on disabled
    // buttons; the empty-state copy / Run-CTA owns the body instead.
    const { getByText, getAllByRole, queryByText } = renderIntl(
      <ProposalRail
        proposals={[]}
        anchors={{}}
        getStatus={noStatus}
        onClose={() => {}}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
      />
    );
    expect(getByText(/All set/)).toBeTruthy();
    expect(queryByText("Accept all")).toBeNull();
    expect(queryByText("Reject all")).toBeNull();
    // role=status announces empty state for assistive tech. The rail now
    // carries TWO status regions: the empty-state visible message and the
    // sr-only live-region announcer (W6 T-38). Both should mount.
    const statuses = getAllByRole("status");
    expect(statuses.length).toBeGreaterThanOrEqual(2);
    expect(statuses.some((el) => /All set/.test(el.textContent ?? ""))).toBe(
      true
    );
    expect(
      statuses.some((el) => /All proposals resolved/.test(el.textContent ?? ""))
    ).toBe(true);
  });

  it("returns null on mobile (sheet handles the mobile viewport)", () => {
    const { container } = renderIntl(
      <ProposalRail
        proposals={[proposal("a:0")]}
        anchors={{ "a:0": "#1" }}
        getStatus={noStatus}
        onClose={() => {}}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
        isMobile={true}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders the j/k/y/n/Esc kbd hint footer", () => {
    const { getByText } = renderIntl(
      <ProposalRail
        proposals={[proposal("a:0")]}
        anchors={{ "a:0": "#1" }}
        getStatus={noStatus}
        onClose={() => {}}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
      />
    );
    expect(getByText("j")).toBeTruthy();
    expect(getByText("k")).toBeTruthy();
    expect(getByText("y")).toBeTruthy();
    expect(getByText("n")).toBeTruthy();
    expect(getByText("Esc")).toBeTruthy();
  });

  it("propagates onAccept / onIgnore / onSelect from cards", () => {
    const onAccept = vi.fn();
    const onIgnore = vi.fn();
    const onSelect = vi.fn();
    const { getAllByText, getByText } = renderIntl(
      <ProposalRail
        proposals={[proposal("a:0")]}
        anchors={{ "a:0": "#1" }}
        getStatus={noStatus}
        onClose={() => {}}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
        onAccept={onAccept}
        onIgnore={onIgnore}
        onSelect={onSelect}
      />
    );
    // Accept all is in the header; the card's Accept button is a separate node.
    const accepts = getAllByText("Accept");
    fireEvent.click(accepts[accepts.length - 1]!);
    expect(onAccept).toHaveBeenCalledWith("a:0");

    fireEvent.click(getByText("Ignore"));
    expect(onIgnore).toHaveBeenCalledWith("a:0");
  });

  it("forwards getStatus result through to the card chrome", () => {
    const { getByText } = renderIntl(
      <ProposalRail
        proposals={[proposal("a:0")]}
        anchors={{ "a:0": "#1" }}
        getStatus={(id) => (id === "a:0" ? "outdated" : null)}
        onClose={() => {}}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
      />
    );
    expect(getByText(/Outdated/)).toBeTruthy();
    expect(getByText("↻ Re-run")).toBeTruthy();
  });

  // PR #123 follow-up #15: docked variant conforms to the shared activity-bar
  // panel chrome — w-full/hidden collapse — matching IssuesPanel / GlossaryPanel
  // / WordListPanel siblings. Width is now owned by PanelDock; panels use
  // `hidden` (display:none) when collapsed so transient UI state is preserved.
  it("docked variant is hidden when isExpanded=false (matches sibling panels)", () => {
    const { container } = renderIntl(
      <ProposalRail
        docked
        isExpanded={false}
        proposals={[]}
        anchors={{}}
        getStatus={noStatus}
        onClose={() => {}}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
      />
    );
    const aside = container.querySelector("[data-proofread-rail-docked]");
    expect(aside).not.toBeNull();
    // `hidden` (display:none) keeps the panel mounted but invisible and removes
    // it from the AT tree natively — matching the 5 sibling panels, no
    // aria-hidden needed (PanelDock owns the column width).
    expect(aside?.className ?? "").toMatch(/hidden/);
    expect(aside?.className ?? "").not.toMatch(/w-80\b/);
    expect(aside?.getAttribute("aria-hidden")).toBeNull();
  });

  it("docked variant renders w-full + border-l when isExpanded=true", () => {
    const { container } = renderIntl(
      <ProposalRail
        docked
        isExpanded={true}
        proposals={[]}
        anchors={{}}
        getStatus={noStatus}
        onClose={() => {}}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
      />
    );
    const aside = container.querySelector("[data-proofread-rail-docked]");
    expect(aside).not.toBeNull();
    expect(aside?.className ?? "").toMatch(/w-full\b/);
    expect(aside?.className ?? "").toMatch(/border-l\b/);
    expect(aside?.getAttribute("aria-hidden")).toBeNull();
  });

  // PR #123 follow-up #14: empty-state Run-CTA replaces "All set" when the
  // panel opens before any proofread run has fired. Mobile tab parity —
  // tapping Proofread should give the user something to do, not a blank
  // sheet.
  it("renders the Run-CTA empty state when hasRun=false + onRunWholeDocument supplied", () => {
    const onRunWholeDocument = vi.fn();
    const { getByText, queryByText } = renderIntl(
      <ProposalRail
        proposals={[]}
        anchors={{}}
        getStatus={noStatus}
        onClose={() => {}}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
        hasRun={false}
        onRunWholeDocument={onRunWholeDocument}
      />
    );
    expect(getByText("Run proofread")).toBeTruthy();
    // The "All set" copy stays out — that's the post-run empty state.
    expect(queryByText(/All set/)).toBeNull();
    fireEvent.click(getByText("Run proofread"));
    expect(onRunWholeDocument).toHaveBeenCalledTimes(1);
  });

  it("renders the All-set copy (not the Run-CTA) when hasRun=true and no proposals", () => {
    const { getByText, queryByText } = renderIntl(
      <ProposalRail
        proposals={[]}
        anchors={{}}
        getStatus={noStatus}
        onClose={() => {}}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
        hasRun={true}
        onRunWholeDocument={() => {}}
      />
    );
    expect(getByText(/All set/)).toBeTruthy();
    expect(queryByText("Run proofread")).toBeNull();
  });
});
