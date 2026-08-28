// @vitest-environment jsdom
/**
 * Spec 050 refactor — design-intent override (2026-06-03):
 * the right activity strip is **mode-invariant**. Both Proofread (✦) and
 * Issues (⚠) render unconditionally, separated by a permanent hairline
 * that reads as a section rule between "this-document review" (Proofread)
 * and "shared/global knowledge" (Issues + History + Review log + Glossary
 * + Dictionary) — not a mode marker.
 *
 * These tests pin the no-mode-branching contract so a future "let's hide
 * Issues in mono" or "let's gate Proofread to mono" change can't sneak
 * through. Also pin the lucide migration (was: hand-rolled heroicons
 * paths) and the Glossary↔Dictionary metaphor swap.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { fireEvent, cleanup, screen } from "@testing-library/react";
import { renderIntl } from "@/test/intl";

import { PanelIconStrip } from "../PanelIconStrip";

afterEach(cleanup);

const defaultProps = {
  activePanel: "none" as const,
  onTogglePanel: vi.fn(),
  issuesSummary: null,
  proofreadProposalCount: 0,
  versionCount: 0,
  reviewLogCount: 0,
  glossaryCount: 0,
  wordListCount: 0,
  translationMemoryCount: 0,
};

describe("PanelIconStrip — mode-invariant chrome", () => {
  it("renders 7 buttons in fixed order: Proofread, Issues, History, Review Log, Glossary, Dictionary, Translation Memory", () => {
    const { container } = renderIntl(<PanelIconStrip {...defaultProps} />);
    const labels = Array.from(container.querySelectorAll("button"))
      .map((b) => b.getAttribute("aria-label") ?? "")
      .filter(Boolean);
    expect(labels).toEqual([
      "Toggle Proofread panel",
      "Toggle Issues",
      "Toggle History",
      "Toggle Review Log",
      "Toggle Glossary",
      "Toggle Dictionary",
      "Toggle Translation Memory",
    ]);
  });

  it("renders a hairline separator between the Proofread slot and the shared knowledge group", () => {
    const { getByTestId, container } = renderIntl(
      <PanelIconStrip {...defaultProps} />
    );
    const sep = getByTestId("panel-strip-separator");
    expect(sep.className).toContain("h-px");
    // The separator must sit between the first button (Proofread) and the
    // second button (Issues) — verifying it isn't accidentally hoisted to
    // the top or buried at the bottom of the strip.
    const buttons = Array.from(container.querySelectorAll("button"));
    const allChildren = Array.from(sep.parentElement!.children);
    const proofreadIdx = allChildren.indexOf(buttons[0]!);
    const sepIdx = allChildren.indexOf(sep);
    const issuesIdx = allChildren.indexOf(buttons[1]!);
    expect(proofreadIdx).toBeLessThan(sepIdx);
    expect(sepIdx).toBeLessThan(issuesIdx);
  });

  it("shows an Issues badge (warning pill) when checkSummary.total > 0", () => {
    const { container } = renderIntl(
      <PanelIconStrip
        {...defaultProps}
        issuesSummary={{
          total: 7,
          errors: 0,
          warnings: 3,
          info: 4,
          annotations: [],
        }}
      />
    );
    const badge = container.querySelector(".text-warning-foreground");
    expect(badge).toBeTruthy();
    expect(badge!.textContent).toBe("7");
  });

  // Guards the review finding that the strip pill was a fixed `bg-warning`
  // while IssuesPanel's header rendered destructive for the same document.
  // The old fixture here carried `errors: 1` and still asserted warning.
  it("escalates the Issues badge to destructive when errors are present", () => {
    const { container } = renderIntl(
      <PanelIconStrip
        {...defaultProps}
        issuesSummary={{
          total: 7,
          errors: 1,
          warnings: 2,
          info: 4,
          annotations: [],
        }}
      />
    );
    expect(container.querySelector(".text-warning-foreground")).toBeNull();
    const badge = container.querySelector(".text-destructive-foreground");
    expect(badge).toBeTruthy();
    expect(badge!.textContent).toBe("7");
  });

  it("shows a primary-pill Proofread badge with proofreadProposalCount", () => {
    const { container } = renderIntl(
      <PanelIconStrip {...defaultProps} proofreadProposalCount={4} />
    );
    const badge = container.querySelector(".text-primary-foreground");
    expect(badge).toBeTruthy();
    expect(badge!.textContent).toBe("4");
  });

  it("hides badges when their counts are 0", () => {
    const { container } = renderIntl(<PanelIconStrip {...defaultProps} />);
    const badges = container.querySelectorAll(".rounded-full");
    expect(badges.length).toBe(0);
  });

  it("dispatches onTogglePanel('proofread') when the Proofread button is clicked", () => {
    const onToggle = vi.fn();
    const { getByLabelText } = renderIntl(
      <PanelIconStrip {...defaultProps} onTogglePanel={onToggle} />
    );
    fireEvent.click(getByLabelText("Toggle Proofread panel"));
    expect(onToggle).toHaveBeenCalledWith("proofread");
  });

  it("dispatches onTogglePanel('issues') when the Issues button is clicked", () => {
    const onToggle = vi.fn();
    const { getByLabelText } = renderIntl(
      <PanelIconStrip {...defaultProps} onTogglePanel={onToggle} />
    );
    fireEvent.click(getByLabelText("Toggle Issues"));
    expect(onToggle).toHaveBeenCalledWith("issues");
  });

  it("highlights the active panel (flat vertical bar + primary wash + text-primary)", () => {
    const { getByLabelText } = renderIntl(
      <PanelIconStrip {...defaultProps} activePanel="proofread" />
    );
    const btn = getByLabelText("Toggle Proofread panel");
    expect(btn.getAttribute("aria-pressed")).toBe("true");
    expect(btn.className).toContain("text-primary");
    const indicator = btn.querySelector(".bg-primary");
    expect(indicator).toBeTruthy();
  });

  it("renders lucide stroke-only icons (fill='none') across the strip", () => {
    // Heroicons SVGs were swapped for lucide named exports — every icon
    // in the strip now follows the lucide stroke-only convention.
    // Regression guard for accidental reintroduction of fill='currentColor'
    // hand-rolled paths.
    const { container } = renderIntl(<PanelIconStrip {...defaultProps} />);
    const svgs = container.querySelectorAll("button svg");
    expect(svgs.length).toBe(7);
    for (const svg of Array.from(svgs)) {
      expect(svg.getAttribute("fill")).toBe("none");
    }
  });
});

describe("PanelIconStrip dual active", () => {
  const base = {
    onTogglePanel: vi.fn(),
    issuesSummary: null,
    proofreadProposalCount: 0,
    versionCount: 0,
    reviewLogCount: 0,
    glossaryCount: 0,
    wordListCount: 0,
    translationMemoryCount: 0,
  };

  it("marks both primary and secondary icons pressed", () => {
    renderIntl(
      <PanelIconStrip
        {...base}
        activePanel="issues"
        secondaryPanel="glossary"
      />
    );
    expect(
      screen
        .getByRole("button", { name: /Toggle Issues/ })
        .getAttribute("aria-pressed")
    ).toBe("true");
    expect(
      screen
        .getByRole("button", { name: /Toggle Glossary/ })
        .getAttribute("aria-pressed")
    ).toBe("true");
    expect(
      screen
        .getByRole("button", { name: /Toggle History/ })
        .getAttribute("aria-pressed")
    ).toBe("false");
  });

  it("defaults to single-active when no secondary is passed", () => {
    renderIntl(<PanelIconStrip {...base} activePanel="issues" />);
    expect(
      screen
        .getByRole("button", { name: /Toggle Glossary/ })
        .getAttribute("aria-pressed")
    ).toBe("false");
  });
});
