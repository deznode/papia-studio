// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, fireEvent } from "@testing-library/react";

import { ProofreadPopover } from "../ProofreadPopover";
import {
  buildHunks,
  type ActiveProposal,
} from "@/lib/editor/proofread-overlay";
import { renderIntl } from "@/test/intl";

afterEach(cleanup);

function makeProposal(input: {
  paragraphId?: string;
  before?: string;
  after?: string;
  rationale?: string;
  ruleChips?: string[];
}): ActiveProposal {
  const before = input.before ?? "the quick brown fox";
  const after = input.after ?? "the slow brown fox";
  return {
    paragraphId: input.paragraphId ?? "aaaaaaaa:0",
    startOffset: 0,
    before,
    after,
    rationale: input.rationale ?? "Tighten the verb phrase.",
    ruleIds: ["STYLE_BREVITY"],
    ruleChips: input.ruleChips ?? ["Style"],
    hunks: buildHunks(before, after),
    focusedHunkIndex: -1,
  };
}

describe("ProofreadPopover", () => {
  it("renders nothing when proposal is null", () => {
    const { container } = renderIntl(
      <ProofreadPopover
        proposal={null}
        anchorRect={{ top: 0, left: 0 }}
        onAcceptAll={() => undefined}
        onReject={() => undefined}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders nothing when anchorRect is null", () => {
    const { container } = renderIntl(
      <ProofreadPopover
        proposal={makeProposal({})}
        anchorRect={null}
        onAcceptAll={() => undefined}
        onReject={() => undefined}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders chips, change count, rationale, and actions", () => {
    renderIntl(
      <ProofreadPopover
        proposal={makeProposal({
          ruleChips: ["Calque", "Glossary", "Style"],
          rationale: "Tightens the verb phrase per the style guide.",
        })}
        anchorRect={{ top: 100, left: 200 }}
        onAcceptAll={() => undefined}
        onReject={() => undefined}
      />
    );
    expect(screen.getByText("Calque")).toBeTruthy();
    expect(screen.getByText("Glossary")).toBeTruthy();
    expect(screen.getByText("Style")).toBeTruthy();
    expect(screen.getByText("1 change")).toBeTruthy();
    expect(
      screen.getByText("Tightens the verb phrase per the style guide.")
    ).toBeTruthy();
    expect(screen.getByTestId("proofread-popover-accept-all")).toBeTruthy();
    expect(screen.getByTestId("proofread-popover-reject")).toBeTruthy();
  });

  it("pluralizes the change count and truncates rationale > 200 chars", () => {
    const long = "x".repeat(250);
    renderIntl(
      <ProofreadPopover
        proposal={makeProposal({
          before: "foo aaa bar bbb baz",
          after: "foo ccc bar ddd baz",
          rationale: long,
        })}
        anchorRect={{ top: 0, left: 0 }}
        onAcceptAll={() => undefined}
        onReject={() => undefined}
      />
    );
    // Multi-hunk proposal → "N changes" plural.
    expect(screen.getByText(/^\d+ changes$/)).toBeTruthy();
    // Rationale truncated to 200 chars including ellipsis.
    const para = screen.getByText(
      (text) => text.startsWith("x") && text.endsWith("…")
    );
    expect(para.textContent?.length).toBeLessThanOrEqual(200);
  });

  it("clips chips to a max of 3 even when more are supplied", () => {
    renderIntl(
      <ProofreadPopover
        proposal={makeProposal({ ruleChips: ["A", "B", "C", "D", "E"] })}
        anchorRect={{ top: 0, left: 0 }}
        onAcceptAll={() => undefined}
        onReject={() => undefined}
      />
    );
    expect(screen.getByText("A")).toBeTruthy();
    expect(screen.getByText("B")).toBeTruthy();
    expect(screen.getByText("C")).toBeTruthy();
    expect(screen.queryByText("D")).toBeNull();
    expect(screen.queryByText("E")).toBeNull();
  });

  it("fires onAcceptAll and onReject when the buttons are clicked", () => {
    const onAcceptAll = vi.fn();
    const onReject = vi.fn();
    renderIntl(
      <ProofreadPopover
        proposal={makeProposal({})}
        anchorRect={{ top: 0, left: 0 }}
        onAcceptAll={onAcceptAll}
        onReject={onReject}
      />
    );
    fireEvent.click(screen.getByTestId("proofread-popover-accept-all"));
    fireEvent.click(screen.getByTestId("proofread-popover-reject"));
    expect(onAcceptAll).toHaveBeenCalledTimes(1);
    expect(onReject).toHaveBeenCalledTimes(1);
  });

  it("disables the Accept all button when there are zero hunks ('All set' state)", () => {
    renderIntl(
      <ProofreadPopover
        proposal={makeProposal({ before: "same", after: "same" })}
        anchorRect={{ top: 0, left: 0 }}
        onAcceptAll={() => undefined}
        onReject={() => undefined}
      />
    );
    expect(screen.getByText("All set")).toBeTruthy();
    const accept = screen.getByTestId<HTMLButtonElement>(
      "proofread-popover-accept-all"
    );
    expect(accept.disabled).toBe(true);
  });

  describe("mobile anchoring (spec 050 W5 T-28)", () => {
    it("clamps `left` to the viewport when viewportWidth is provided", () => {
      // viewportWidth=375 (mobile); requested left=320; max-width=520; gap=8.
      // Expected clamp: max(8, min(320, 375 - 520 - 8)) = max(8, -153) = 8.
      renderIntl(
        <ProofreadPopover
          proposal={makeProposal({})}
          anchorRect={{ top: 200, left: 320, viewportWidth: 375 }}
          onAcceptAll={() => undefined}
          onReject={() => undefined}
        />
      );
      const popover = screen.getByTestId<HTMLDivElement>("proofread-popover");
      expect(popover.style.left).toBe("8px");
    });

    it("honours the caller's `left` verbatim when viewportWidth is omitted", () => {
      renderIntl(
        <ProofreadPopover
          proposal={makeProposal({})}
          anchorRect={{ top: 200, left: 200 }}
          onAcceptAll={() => undefined}
          onReject={() => undefined}
        />
      );
      const popover = screen.getByTestId<HTMLDivElement>("proofread-popover");
      expect(popover.style.left).toBe("200px");
    });

    it("flips above when placement='above' (line is in bottom 30% of viewport)", () => {
      renderIntl(
        <ProofreadPopover
          proposal={makeProposal({})}
          anchorRect={{ top: 700, left: 50, placement: "above" }}
          onAcceptAll={() => undefined}
          onReject={() => undefined}
        />
      );
      const popover = screen.getByTestId<HTMLDivElement>("proofread-popover");
      expect(popover.getAttribute("data-placement")).toBe("above");
      // Above-placement removes the below-gap and applies a translateY so
      // the popover bottom sits above `top` by POPOVER_GAP (12px).
      expect(popover.style.marginTop).toBe("0px");
      expect(popover.style.transform.includes("translateY")).toBe(true);
    });

    it("defaults to below-placement when no placement is supplied", () => {
      renderIntl(
        <ProofreadPopover
          proposal={makeProposal({})}
          anchorRect={{ top: 100, left: 50 }}
          onAcceptAll={() => undefined}
          onReject={() => undefined}
        />
      );
      const popover = screen.getByTestId<HTMLDivElement>("proofread-popover");
      expect(popover.getAttribute("data-placement")).toBe("below");
      expect(popover.style.marginTop).toBe("12px");
      expect(popover.style.transform).toBe("");
    });

    it("Accept all / Reject CTAs carry min-h-[44px] for mobile tap targets", () => {
      renderIntl(
        <ProofreadPopover
          proposal={makeProposal({})}
          anchorRect={{ top: 0, left: 0 }}
          onAcceptAll={() => undefined}
          onReject={() => undefined}
        />
      );
      const accept = screen.getByTestId<HTMLButtonElement>(
        "proofread-popover-accept-all"
      );
      const reject = screen.getByTestId<HTMLButtonElement>(
        "proofread-popover-reject"
      );
      expect(accept.className.includes("min-h-[44px]")).toBe(true);
      expect(reject.className.includes("min-h-[44px]")).toBe(true);
    });
  });
});
