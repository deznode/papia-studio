// @vitest-environment jsdom
/**
 * Spec 050 refactor / W5 — PanelIconStrip is now a real VS Code–style
 * activity bar: the first slot is mode-derived (Issues in bilingual,
 * Proofread in monolingual), the other four panels are mode-invariant, and
 * a hairline separator divides the two groups.
 *
 * These tests pin the mode swap contract so a future re-arrange of
 * `PANEL_ITEMS` can't silently lose the Issues/Proofread split.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";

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
};

describe("PanelIconStrip — mode-aware first slot", () => {
  describe("bilingual mode", () => {
    it("renders Issues as the first item", () => {
      const { container } = render(
        <PanelIconStrip {...defaultProps} mode="bilingual" />
      );
      const buttons = container.querySelectorAll("button");
      expect(buttons[0]?.getAttribute("aria-label")).toBe("Toggle Issues");
    });

    it("does not render a Proofread toggle", () => {
      const { queryByLabelText } = render(
        <PanelIconStrip {...defaultProps} mode="bilingual" />
      );
      expect(queryByLabelText("Toggle Proofread panel")).toBeNull();
    });

    it("shows an Issues badge when checkSummary.total > 0", () => {
      const { container } = render(
        <PanelIconStrip
          {...defaultProps}
          mode="bilingual"
          issuesSummary={{
            total: 7,
            errors: 1,
            warnings: 2,
            info: 4,
            annotations: [],
          }}
        />
      );
      const badge = container.querySelector(".text-destructive");
      expect(badge).toBeTruthy();
      expect(badge!.textContent).toBe("7");
    });
  });

  describe("monolingual mode", () => {
    it("renders Proofread as the first item (Issues is gone)", () => {
      const { container, queryByLabelText } = render(
        <PanelIconStrip {...defaultProps} mode="monolingual" />
      );
      const buttons = container.querySelectorAll("button");
      expect(buttons[0]?.getAttribute("aria-label")).toBe(
        "Toggle Proofread panel"
      );
      expect(queryByLabelText("Toggle Issues")).toBeNull();
    });

    it("uses the SparkleIcon (currentColor fill) for the Proofread slot", () => {
      const { container } = render(
        <PanelIconStrip {...defaultProps} mode="monolingual" />
      );
      const proofreadBtn = container.querySelector(
        'button[aria-label="Toggle Proofread panel"]'
      );
      expect(proofreadBtn).toBeTruthy();
      // SparkleIcon emits a fill="currentColor" <svg> (vs. the other panels'
      // stroke-only outlines).
      const svg = proofreadBtn!.querySelector("svg");
      expect(svg?.getAttribute("fill")).toBe("currentColor");
    });

    it("shows a primary-coloured badge with proofreadProposalCount", () => {
      const { container } = render(
        <PanelIconStrip
          {...defaultProps}
          mode="monolingual"
          proofreadProposalCount={4}
        />
      );
      const badge = container.querySelector(".text-primary");
      expect(badge).toBeTruthy();
      expect(badge!.textContent).toBe("4");
    });

    it("hides the Proofread badge when proposal count is 0", () => {
      const { container } = render(
        <PanelIconStrip
          {...defaultProps}
          mode="monolingual"
          proofreadProposalCount={0}
        />
      );
      const badges = container.querySelectorAll(".rounded-full");
      expect(badges.length).toBe(0);
    });

    it("dispatches onTogglePanel('proofread') on click", () => {
      const onToggle = vi.fn();
      const { getByLabelText } = render(
        <PanelIconStrip
          {...defaultProps}
          mode="monolingual"
          onTogglePanel={onToggle}
        />
      );
      fireEvent.click(getByLabelText("Toggle Proofread panel"));
      expect(onToggle).toHaveBeenCalledWith("proofread");
    });
  });

  describe("mode-invariant chrome", () => {
    it("renders a hairline separator between the first slot and the common items", () => {
      const { getByTestId } = render(
        <PanelIconStrip {...defaultProps} mode="bilingual" />
      );
      const sep = getByTestId("panel-strip-separator");
      expect(sep.className).toContain("h-px");
    });

    it("renders the four common items in both modes (history, reviewlog, glossary, wordlist)", () => {
      for (const mode of ["bilingual", "monolingual"] as const) {
        cleanup();
        const { container } = render(
          <PanelIconStrip {...defaultProps} mode={mode} />
        );
        const labels = Array.from(container.querySelectorAll("button"))
          .map((b) => b.getAttribute("aria-label") ?? "")
          .filter(Boolean);
        expect(labels).toContain("Toggle History");
        expect(labels).toContain("Toggle Review Log");
        expect(labels).toContain("Toggle Glossary");
        expect(labels).toContain("Toggle Dictionary");
        // 1 first slot + 4 common = 5 buttons total.
        expect(labels).toHaveLength(5);
      }
    });

    it("highlights the active panel (border-l-2 + text-primary)", () => {
      const { getByLabelText } = render(
        <PanelIconStrip
          {...defaultProps}
          mode="monolingual"
          activePanel="proofread"
        />
      );
      const btn = getByLabelText("Toggle Proofread panel");
      expect(btn.getAttribute("aria-pressed")).toBe("true");
      expect(btn.className).toContain("border-primary");
      expect(btn.className).toContain("text-primary");
    });
  });
});
