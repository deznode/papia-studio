// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";

import { ProposalSheet } from "../ProposalSheet";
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

describe("ProposalSheet (spec 050 W5 T-26)", () => {
  it("renders nothing when open=false", () => {
    const { container } = renderIntl(
      <ProposalSheet
        open={false}
        onClose={() => {}}
        proposals={[]}
        anchors={{}}
        getStatus={noStatus}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
      />
    );
    expect(container.innerHTML).toBe("");
  });

  it("renders header count + Accept all / Reject all when open with proposals", () => {
    renderIntl(
      <ProposalSheet
        open
        onClose={() => {}}
        proposals={[proposal("a:0"), proposal("b:10")]}
        anchors={{ "a:0": "#1", "b:10": "#2" }}
        getStatus={noStatus}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
      />
    );
    expect(screen.getByText("Proofread (2)")).toBeTruthy();
    expect(screen.getByLabelText("Accept all proposals")).toBeTruthy();
    expect(screen.getByLabelText("Reject all proposals")).toBeTruthy();
  });

  it("renders the empty-state copy when there are no proposals", () => {
    renderIntl(
      <ProposalSheet
        open
        onClose={() => {}}
        proposals={[]}
        anchors={{}}
        getStatus={noStatus}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
        hasRun
      />
    );
    expect(screen.getByText("All set — your Kriolu looks clean.")).toBeTruthy();
  });

  // PR #123 follow-up #14: prior behavior gated the sheet on
  // `proofreadHasProposals`, so tapping the mobile Proofread tab when no
  // run had fired was a no-op. The sheet now opens on the same panel-active
  // signal as Glossary / Dictionary / History and surfaces a Run-CTA when
  // the queue is empty + nothing has been run yet.
  it("renders a Run-CTA when open + no proposals + hasRun=false", () => {
    const onRunWholeDocument = vi.fn();
    renderIntl(
      <ProposalSheet
        open
        onClose={() => {}}
        proposals={[]}
        anchors={{}}
        getStatus={noStatus}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
        hasRun={false}
        onRunWholeDocument={onRunWholeDocument}
      />
    );
    expect(screen.getByText("Run proofread")).toBeTruthy();
    expect(screen.queryByText("All set — your Kriolu looks clean.")).toBeNull();
    fireEvent.click(screen.getByText("Run proofread"));
    expect(onRunWholeDocument).toHaveBeenCalledTimes(1);
  });

  it("renders one ProposalCard per proposal in the order given", () => {
    renderIntl(
      <ProposalSheet
        open
        onClose={() => {}}
        proposals={[proposal("a:0"), proposal("b:10"), proposal("c:20")]}
        anchors={{ "a:0": "#1", "b:10": "#2", "c:20": "#3" }}
        getStatus={noStatus}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
      />
    );
    const articles = screen.getAllByRole("article");
    expect(articles).toHaveLength(3);
    expect(articles[0]!.getAttribute("aria-label")).toBe("Proposal #1");
    expect(articles[1]!.getAttribute("aria-label")).toBe("Proposal #2");
    expect(articles[2]!.getAttribute("aria-label")).toBe("Proposal #3");
  });

  it("opens at 50% by default and expands to 10% (90% height) when a card is selected", () => {
    const { container, rerender } = renderIntl(
      <ProposalSheet
        open
        onClose={() => {}}
        proposals={[proposal("a:0")]}
        anchors={{ "a:0": "#1" }}
        getStatus={noStatus}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
        selectedId={null}
      />
    );
    const dialogDefault =
      container.querySelector<HTMLDivElement>('[role="dialog"]');
    expect(dialogDefault!.style.top).toBe("50%");

    rerender(
      <ProposalSheet
        open
        onClose={() => {}}
        proposals={[proposal("a:0")]}
        anchors={{ "a:0": "#1" }}
        getStatus={noStatus}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
        selectedId="a:0"
      />
    );
    const dialogExpanded =
      container.querySelector<HTMLDivElement>('[role="dialog"]');
    expect(dialogExpanded!.style.top).toBe("10%");
  });

  it("calls onAcceptAll when the header Accept all button is clicked", () => {
    const onAcceptAll = vi.fn();
    renderIntl(
      <ProposalSheet
        open
        onClose={() => {}}
        proposals={[proposal("a:0")]}
        anchors={{ "a:0": "#1" }}
        getStatus={noStatus}
        onAcceptAll={onAcceptAll}
        onRejectAll={() => {}}
      />
    );
    fireEvent.click(screen.getByLabelText("Accept all proposals"));
    expect(onAcceptAll).toHaveBeenCalledTimes(1);
  });

  it("disables header CTAs when the proposal list is empty", () => {
    renderIntl(
      <ProposalSheet
        open
        onClose={() => {}}
        proposals={[]}
        anchors={{}}
        getStatus={noStatus}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
      />
    );
    expect(
      screen.getByLabelText<HTMLButtonElement>("Accept all proposals").disabled
    ).toBe(true);
    expect(
      screen.getByLabelText<HTMLButtonElement>("Reject all proposals").disabled
    ).toBe(true);
  });

  it("opens a confirm dialog before invoking onRejectAll", () => {
    const onRejectAll = vi.fn();
    renderIntl(
      <ProposalSheet
        open
        onClose={() => {}}
        proposals={[proposal("a:0")]}
        anchors={{ "a:0": "#1" }}
        getStatus={noStatus}
        onAcceptAll={() => {}}
        onRejectAll={onRejectAll}
      />
    );
    fireEvent.click(screen.getByLabelText("Reject all proposals"));
    // The confirm dialog renders the dangerous button + the description.
    expect(screen.getByText("Reject all proposals?")).toBeTruthy();
    expect(onRejectAll).not.toHaveBeenCalled();
    const confirms = screen.getAllByText("Reject all");
    // Last "Reject all" is the destructive confirm CTA in ConfirmDialog.
    fireEvent.click(confirms[confirms.length - 1]!);
    expect(onRejectAll).toHaveBeenCalledTimes(1);
  });

  it("invokes onClose (non-destructive) — NOT onRejectAll — when the backdrop is clicked", () => {
    // PR #123 fix #6: backdrop close is panel-collapse, not "discard the
    // run". The destructive escape lives behind the explicit "Reject all"
    // header button + ConfirmDialog. Asserting they're distinct callbacks
    // protects against a future refactor accidentally collapsing them.
    const onClose = vi.fn();
    const onRejectAll = vi.fn();
    const { container } = renderIntl(
      <ProposalSheet
        open
        onClose={onClose}
        proposals={[proposal("a:0")]}
        anchors={{ "a:0": "#1" }}
        getStatus={noStatus}
        onAcceptAll={() => {}}
        onRejectAll={onRejectAll}
      />
    );
    const backdrop = container.querySelector(".backdrop-blur-sm");
    fireEvent.click(backdrop!);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onRejectAll).not.toHaveBeenCalled();
  });

  it("the body never contains the desktop j/k/y/n kbd hints (FR-009: mobile is tap-only)", () => {
    renderIntl(
      <ProposalSheet
        open
        onClose={() => {}}
        proposals={[proposal("a:0")]}
        anchors={{ "a:0": "#1" }}
        getStatus={noStatus}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
      />
    );
    expect(screen.queryByText(/j.*k.*move/i)).toBeNull();
    expect(screen.queryByText(/Continue on desktop/i)).toBeNull();
  });
});
