// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent } from "@testing-library/react";

import { ProposalCard } from "../ProposalCard";
import type { ProofreadProposal } from "@/lib/proofread/types";
import { renderIntl } from "@/test/intl";

function makeProposal(
  overrides: Partial<ProofreadProposal> = {}
): ProofreadProposal {
  return {
    paragraphId: "a3f9c1d2:0",
    before: "Mas kel kasa é grandi.",
    after: "Ma kel kasa e grandi.",
    rationale:
      "'Mas' is a Portuguese calque for the conjunction 'but'; ALUPEC uses 'ma'.",
    categories: ["orthography"],
    ruleIds: ["ALUPEC_CALQUE_MAS"],
    ...overrides,
  };
}

afterEach(cleanup);

describe("ProposalCard", () => {
  it("renders anchor + chip + rationale + Accept/Ignore/Edit footer in default state", () => {
    const proposal = makeProposal();
    const { getByText, queryByText } = renderIntl(
      <ProposalCard proposal={proposal} anchor="#1" />
    );
    expect(getByText("#1")).toBeTruthy();
    // Refactor W2: chip labels are title-case (rule-ID-derived first, then
    // category fallback). `ALUPEC_CALQUE_MAS` → "Calque", `orthography`
    // dedups into the rule label.
    expect(getByText("Calque")).toBeTruthy();
    expect(getByText("Orthography")).toBeTruthy();
    expect(
      getByText(/Mas' is a Portuguese calque for the conjunction 'but'/)
    ).toBeTruthy();
    expect(getByText("Accept")).toBeTruthy();
    expect(getByText("Ignore")).toBeTruthy();
    // PR #123 follow-up #15: label shortened from "Edit then accept" → "Edit"
    // so the three default-state buttons fit in the new w-80 docked rail
    // without wrapping. The aria-label preserves the "then accept" intent
    // for assistive tech.
    expect(getByText("Edit")).toBeTruthy();
    expect(getByText("Edit").getAttribute("aria-label")).toBe(
      "Edit proposal then accept"
    );
    expect(queryByText(/Outdated/)).toBeNull();
  });

  it("Accept button fires onAccept with paragraph ID and stops propagation", () => {
    const onAccept = vi.fn();
    const onSelect = vi.fn();
    const { getByText } = renderIntl(
      <ProposalCard
        proposal={makeProposal()}
        anchor="#1"
        onAccept={onAccept}
        onSelect={onSelect}
      />
    );
    fireEvent.click(getByText("Accept"));
    expect(onAccept).toHaveBeenCalledWith("a3f9c1d2:0");
    // The footer click handler stops propagation — onSelect must NOT fire.
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("Ignore button fires onIgnore", () => {
    const onIgnore = vi.fn();
    const { getByText } = renderIntl(
      <ProposalCard proposal={makeProposal()} anchor="#1" onIgnore={onIgnore} />
    );
    fireEvent.click(getByText("Ignore"));
    expect(onIgnore).toHaveBeenCalledWith("a3f9c1d2:0");
  });

  it("clicking the card body surfaces onSelect with the paragraph ID", () => {
    const onSelect = vi.fn();
    const { getByRole } = renderIntl(
      <ProposalCard proposal={makeProposal()} anchor="#1" onSelect={onSelect} />
    );
    fireEvent.click(getByRole("article"));
    expect(onSelect).toHaveBeenCalledWith("a3f9c1d2:0");
  });

  it("renders the outdated footer (↻ Re-run only) when status is 'outdated'", () => {
    const onRerun = vi.fn();
    const { getByText, queryByText } = renderIntl(
      <ProposalCard
        proposal={makeProposal()}
        anchor="#1"
        status="outdated"
        onRerun={onRerun}
      />
    );
    expect(getByText(/Outdated/)).toBeTruthy();
    expect(getByText("↻ Re-run")).toBeTruthy();
    // Accept/Ignore/Edit are hidden in the outdated state per T-12 acceptance.
    expect(queryByText("Accept")).toBeNull();
    expect(queryByText("Ignore")).toBeNull();
    expect(queryByText("Edit")).toBeNull();

    fireEvent.click(getByText("↻ Re-run"));
    expect(onRerun).toHaveBeenCalledWith("a3f9c1d2:0");
  });

  it("hides actions in `applied` and `ignored` states", () => {
    const { queryByText } = renderIntl(
      <ProposalCard proposal={makeProposal()} anchor="#1" status="applied" />
    );
    expect(queryByText("Accept")).toBeNull();
    expect(queryByText("Ignore")).toBeNull();
    expect(queryByText("Edit")).toBeNull();
  });

  it("`Edit` swaps the body for a textarea + Save/Cancel footer", () => {
    const onEditAndAccept = vi.fn();
    const { getByText, getByRole, queryByText } = renderIntl(
      <ProposalCard
        proposal={makeProposal()}
        anchor="#1"
        onEditAndAccept={onEditAndAccept}
      />
    );
    fireEvent.click(getByText("Edit"));
    const textarea = getByRole("textbox") as HTMLTextAreaElement;
    expect(textarea.value).toBe("Ma kel kasa e grandi.");
    expect(getByText("Save & accept")).toBeTruthy();
    expect(getByText("Cancel")).toBeTruthy();
    // Accept/Ignore/Edit hidden while editing.
    expect(queryByText("Accept")).toBeNull();

    fireEvent.change(textarea, {
      target: { value: "Ma kel kasa e mutu grandi." },
    });
    fireEvent.click(getByText("Save & accept"));
    expect(onEditAndAccept).toHaveBeenCalledWith(
      "a3f9c1d2:0",
      "Ma kel kasa e mutu grandi."
    );
  });

  it("Cancel returns to the default footer without firing the callback", () => {
    const onEditAndAccept = vi.fn();
    const { getByText, queryByRole } = renderIntl(
      <ProposalCard
        proposal={makeProposal()}
        anchor="#1"
        onEditAndAccept={onEditAndAccept}
      />
    );
    fireEvent.click(getByText("Edit"));
    expect(queryByRole("textbox")).not.toBeNull();
    fireEvent.click(getByText("Cancel"));
    expect(queryByRole("textbox")).toBeNull();
    expect(onEditAndAccept).not.toHaveBeenCalled();
    expect(getByText("Accept")).toBeTruthy();
  });

  it("focus state stamps aria-current and the focus-ring class", () => {
    const { getByRole, rerender } = renderIntl(
      <ProposalCard proposal={makeProposal()} anchor="#1" isFocused={false} />
    );
    expect(getByRole("article").getAttribute("aria-current")).toBeNull();

    rerender(
      <ProposalCard proposal={makeProposal()} anchor="#1" isFocused={true} />
    );
    const focused = getByRole("article");
    expect(focused.getAttribute("aria-current")).toBe("true");
    expect(focused.className).toMatch(/border-primary/);
    expect(focused.className).toMatch(/ring-2/);
  });

  it("renders up to three title-case chips (rule labels first, categories second)", () => {
    // Refactor W2 contract: rule-ID-derived labels surface before category
    // labels, deduped case-insensitively, clamped at 3. Raw uppercase IDs
    // never reach the DOM — labels are authored title-case.
    const proposal = makeProposal({
      categories: ["orthography", "glossary", "style"],
      ruleIds: ["ALUPEC_CALQUE_MAS", "ALUPEC_FORBIDDEN_ACCENT_ACUTE"],
    });
    const { getByText, queryByText } = renderIntl(
      <ProposalCard proposal={proposal} anchor="#1" />
    );
    // Three chips total; rule-derived labels come first.
    expect(getByText("Calque")).toBeTruthy();
    expect(getByText("Accent")).toBeTruthy();
    expect(getByText("Orthography")).toBeTruthy();
    // 4th + 5th category chips (`Glossary`, `Style`) clamp out.
    expect(queryByText("Glossary")).toBeNull();
    expect(queryByText("Style")).toBeNull();
    // No raw uppercase ID ever surfaces.
    expect(queryByText("ALUPEC_CALQUE_MAS")).toBeNull();
    expect(queryByText("ALUPEC_FORBIDDEN_ACCENT_ACUTE")).toBeNull();
    expect(queryByText("orthography")).toBeNull();
  });

  it("drops the Tailwind `uppercase` class from chip spans", () => {
    // Refactor W2: chips are authored title-case (`Calque`, `Orthography`);
    // the rendered span must not force-uppercase them via CSS.
    const { getByText } = renderIntl(
      <ProposalCard proposal={makeProposal()} anchor="#1" />
    );
    const chip = getByText("Calque");
    expect(chip.className).not.toMatch(/\buppercase\b/);
  });

  it("filters junk rule IDs out of chip derivation", () => {
    // Refactor W2: bare numerics and 2-char tokens are dropped at the chip
    // layer instead of leaking through the schema's permissive `z.string()`.
    const proposal = makeProposal({
      categories: ["orthography"],
      ruleIds: ["3", "", "ALUPEC_TX_DIGRAPH"],
    });
    const { getByText, queryByText } = renderIntl(
      <ProposalCard proposal={proposal} anchor="#1" />
    );
    expect(getByText("Digraph")).toBeTruthy();
    expect(getByText("Orthography")).toBeTruthy();
    expect(queryByText("3")).toBeNull();
  });

  it("data-status reflects the prop value (default = 'pending')", () => {
    const { getByRole, rerender } = renderIntl(
      <ProposalCard proposal={makeProposal()} anchor="#1" />
    );
    expect(getByRole("article").getAttribute("data-status")).toBe("pending");

    rerender(
      <ProposalCard proposal={makeProposal()} anchor="#1" status="outdated" />
    );
    expect(getByRole("article").getAttribute("data-status")).toBe("outdated");
  });
});
