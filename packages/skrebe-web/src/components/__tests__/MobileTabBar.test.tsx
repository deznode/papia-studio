// @vitest-environment jsdom
/**
 * Spec 050 refactor — design-intent override (2026-06-03 PM):
 * MobileTabBar is **mode-invariant**, mirroring PanelIconStrip. Both
 * Proofread (✦) and Issues (⚠) render unconditionally as primary tabs.
 * Layout decision: 4 primary tabs (Proofread, Issues, Glossary, Dictionary)
 * + More. History moves to the More popover alongside Review Log (both
 * time-based) so the bar fits comfortably with ≥44px tap targets at 375px.
 *
 * These tests pin the no-mode-branching contract so a future re-arrange
 * can't silently re-introduce the XOR Issues/Proofread first slot or
 * re-promote History out of overflow. Also pin the lucide migration
 * (was: hand-rolled heroicons paths) and the Glossary↔Dictionary metaphor
 * swap.
 */
import { beforeEach, describe, it, expect, vi, afterEach } from "vitest";
import { fireEvent, cleanup } from "@testing-library/react";
import { renderIntl } from "@/test/intl";

// MobileTabBar pulls `useAvailableUpdates` to drive the Marketplace overflow
// badge (spec-043 T-21). Mock it so the test stays isolated from the Dexie
// stack that the real hook walks through `useInstalledPresets` + `useCatalog`.
const availableUpdatesMock = vi.fn();
vi.mock("@/hooks/useAvailableUpdates", () => ({
  useAvailableUpdates: () => availableUpdatesMock(),
}));

// Stub out the saved-catalog-URL read so the test environment doesn't
// require IndexedDB (settingsService → userPreferencesService → Dexie).
vi.mock("@/hooks/useSavedCatalogUrl", () => ({
  useSavedCatalogUrl: () => "https://example.test/catalog.json",
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { MobileTabBar } from "../MobileTabBar";

beforeEach(() => {
  availableUpdatesMock.mockReset();
  availableUpdatesMock.mockReturnValue({
    rows: [],
    updates: [],
    count: 0,
    isLoading: false,
  });
});

afterEach(cleanup);

/** Minimal CheckSummary fixture — only the counts drive badge colour. */
function summaryOf(errors: number, warnings: number) {
  return {
    total: errors + warnings,
    errors,
    warnings,
    info: 0,
    annotations: [],
  };
}

const defaultProps = {
  activePanel: "none" as const,
  onTogglePanel: vi.fn(),
  issuesSummary: null,
  proofreadProposalCount: 0,
  glossaryCount: 0,
  wordListCount: 0,
  versionCount: 0,
  reviewLogCount: 0,
  translationMemoryCount: 0,
};

describe("MobileTabBar — mode-invariant chrome", () => {
  it("renders 5 tabs in fixed order: Proofread, Issues, Glossary, Dictionary, More", () => {
    const { getAllByRole } = renderIntl(<MobileTabBar {...defaultProps} />);
    const tabs = getAllByRole("tab");
    const labels = tabs.map((t) => t.getAttribute("aria-label"));
    expect(labels).toEqual([
      "Proofread",
      "Issues",
      "Glossary",
      "Dictionary",
      "More panels",
    ]);
  });

  it('has role="tablist" on container', () => {
    const { container } = renderIntl(<MobileTabBar {...defaultProps} />);
    const tablist = container.querySelector('[role="tablist"]');
    expect(tablist).toBeTruthy();
  });

  it("shows correct tab labels including Proofread", () => {
    const { container } = renderIntl(<MobileTabBar {...defaultProps} />);
    const text = container.textContent;
    expect(text).toContain("Proofread");
    expect(text).toContain("Issues");
    expect(text).toContain("Glossary");
    expect(text).toContain("Dictionary");
    expect(text).toContain("More");
    // History is no longer primary — it lives in the More popover.
    expect(text).not.toContain("History");
  });

  it("marks active panel tab as selected", () => {
    const { getAllByRole } = renderIntl(
      <MobileTabBar {...defaultProps} activePanel="glossary" />
    );
    const tabs = getAllByRole("tab");
    const glossaryTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "Glossary"
    );
    expect(glossaryTab?.getAttribute("aria-selected")).toBe("true");

    const issuesTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "Issues"
    );
    expect(issuesTab?.getAttribute("aria-selected")).toBe("false");
  });

  it("calls onTogglePanel when a tab is clicked", () => {
    const onToggle = vi.fn();
    const { getAllByRole } = renderIntl(
      <MobileTabBar {...defaultProps} onTogglePanel={onToggle} />
    );
    const tabs = getAllByRole("tab");
    const glossaryTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "Glossary"
    );
    fireEvent.click(glossaryTab!);
    expect(onToggle).toHaveBeenCalledWith("glossary");
  });

  it("calls onTogglePanel('proofread') when the Proofread tab is clicked", () => {
    const onToggle = vi.fn();
    const { getAllByRole } = renderIntl(
      <MobileTabBar {...defaultProps} onTogglePanel={onToggle} />
    );
    const tabs = getAllByRole("tab");
    const proofreadTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "Proofread"
    );
    fireEvent.click(proofreadTab!);
    expect(onToggle).toHaveBeenCalledWith("proofread");
  });

  it("shows a warning-pill issue badge when the document has only warnings", () => {
    const { container } = renderIntl(
      <MobileTabBar {...defaultProps} issuesSummary={summaryOf(0, 5)} />
    );
    const badge = container.querySelector(".text-warning-foreground");
    expect(badge).toBeTruthy();
    expect(badge!.textContent).toBe("5");
  });

  // Guards the review finding that the tab bar showed a fixed warning pill
  // while IssuesPanel's header rendered destructive for the same document.
  it("escalates the issue badge to destructive when errors are present", () => {
    const { container } = renderIntl(
      <MobileTabBar {...defaultProps} issuesSummary={summaryOf(2, 3)} />
    );
    expect(container.querySelector(".text-warning-foreground")).toBeNull();
    const badge = container.querySelector(".text-destructive-foreground");
    expect(badge).toBeTruthy();
    expect(badge!.textContent).toBe("5");
  });

  it("shows a primary-pill proofread badge with proofreadProposalCount", () => {
    const { container } = renderIntl(
      <MobileTabBar {...defaultProps} proofreadProposalCount={3} />
    );
    const badge = container.querySelector(".text-primary-foreground");
    expect(badge).toBeTruthy();
    expect(badge!.textContent).toBe("3");
  });

  it("hides badges when counts are 0", () => {
    const { container } = renderIntl(
      <MobileTabBar
        {...defaultProps}
        issuesSummary={null}
        proofreadProposalCount={0}
      />
    );
    const badges = container.querySelectorAll(".rounded-full");
    expect(badges.length).toBe(0);
  });

  it("opens More popover and shows History + Review Log when More is clicked", () => {
    const { getAllByRole, getByText } = renderIntl(
      <MobileTabBar {...defaultProps} versionCount={7} reviewLogCount={12} />
    );
    const tabs = getAllByRole("tab");
    const moreTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "More panels"
    );
    fireEvent.click(moreTab!);
    expect(getByText("History")).toBeTruthy();
    expect(getByText("Review Log")).toBeTruthy();
  });

  it("calls onTogglePanel for History from popover", () => {
    const onToggle = vi.fn();
    const { getAllByRole, getByText } = renderIntl(
      <MobileTabBar
        {...defaultProps}
        onTogglePanel={onToggle}
        versionCount={3}
      />
    );
    const tabs = getAllByRole("tab");
    const moreTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "More panels"
    );
    fireEvent.click(moreTab!);
    fireEvent.click(getByText("History"));
    expect(onToggle).toHaveBeenCalledWith("history");
  });

  it("calls onTogglePanel for Review Log from popover", () => {
    const onToggle = vi.fn();
    const { getAllByRole, getByText } = renderIntl(
      <MobileTabBar
        {...defaultProps}
        onTogglePanel={onToggle}
        reviewLogCount={5}
      />
    );
    const tabs = getAllByRole("tab");
    const moreTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "More panels"
    );
    fireEvent.click(moreTab!);
    fireEvent.click(getByText("Review Log"));
    expect(onToggle).toHaveBeenCalledWith("reviewlog");
  });

  it("marks More tab as selected when an overflow panel (History or Review Log) is active", () => {
    const { getAllByRole, rerender } = renderIntl(
      <MobileTabBar {...defaultProps} activePanel="history" />
    );
    let tabs = getAllByRole("tab");
    let moreTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "More panels"
    );
    expect(moreTab?.getAttribute("aria-selected")).toBe("true");

    rerender(<MobileTabBar {...defaultProps} activePanel="reviewlog" />);
    tabs = getAllByRole("tab");
    moreTab = tabs.find((t) => t.getAttribute("aria-label") === "More panels");
    expect(moreTab?.getAttribute("aria-selected")).toBe("true");
  });

  // ── spec-043 T-21 ────────────────────────────────────────────────
  it("exposes Marketplace as a link under the More popover", () => {
    const { getAllByRole, getByLabelText } = renderIntl(
      <MobileTabBar {...defaultProps} />
    );
    const tabs = getAllByRole("tab");
    const moreTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "More panels"
    );
    fireEvent.click(moreTab!);
    const link = getByLabelText("Marketplace") as HTMLAnchorElement;
    expect(link.getAttribute("href")).toBe("/marketplace");
  });

  it("shows an update-count badge next to Marketplace when count > 0", () => {
    availableUpdatesMock.mockReturnValue({
      rows: [],
      updates: [],
      count: 4,
      isLoading: false,
    });
    const { getAllByRole, getByLabelText } = renderIntl(
      <MobileTabBar {...defaultProps} />
    );
    const tabs = getAllByRole("tab");
    const moreTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "More panels"
    );
    fireEvent.click(moreTab!);
    const link = getByLabelText("Marketplace");
    expect(link.textContent).toContain("4");
  });

  it("does not show a badge on Marketplace when count is 0", () => {
    const { getAllByRole, getByLabelText } = renderIntl(
      <MobileTabBar {...defaultProps} />
    );
    const tabs = getAllByRole("tab");
    const moreTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "More panels"
    );
    fireEvent.click(moreTab!);
    const link = getByLabelText("Marketplace");
    expect(link.textContent).not.toMatch(/\d/);
  });
});
