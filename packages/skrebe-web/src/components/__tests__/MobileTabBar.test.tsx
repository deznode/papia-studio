// @vitest-environment jsdom
import { beforeEach, describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";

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

const defaultProps = {
  activePanel: "none" as const,
  onTogglePanel: vi.fn(),
  mode: "bilingual" as const,
  issueCount: 0,
  proofreadProposalCount: 0,
  glossaryCount: 0,
  wordListCount: 0,
  versionCount: 0,
  reviewLogCount: 0,
};

describe("MobileTabBar", () => {
  it("renders 5 tabs (4 primary + More)", () => {
    const { getAllByRole } = render(<MobileTabBar {...defaultProps} />);
    const tabs = getAllByRole("tab");
    expect(tabs).toHaveLength(5);
  });

  it('has role="tablist" on container', () => {
    const { container } = render(<MobileTabBar {...defaultProps} />);
    const tablist = container.querySelector('[role="tablist"]');
    expect(tablist).toBeTruthy();
  });

  it("shows correct tab labels", () => {
    const { container } = render(<MobileTabBar {...defaultProps} />);
    const text = container.textContent;
    expect(text).toContain("Issues");
    expect(text).toContain("Glossary");
    expect(text).toContain("Dictionary");
    expect(text).toContain("History");
    expect(text).toContain("More");
  });

  it("marks active panel tab as selected", () => {
    const { getAllByRole } = render(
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
    const { getAllByRole } = render(
      <MobileTabBar {...defaultProps} onTogglePanel={onToggle} />
    );
    const tabs = getAllByRole("tab");
    const glossaryTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "Glossary"
    );
    fireEvent.click(glossaryTab!);
    expect(onToggle).toHaveBeenCalledWith("glossary");
  });

  it("shows issue badge with count and severity", () => {
    const { container } = render(
      <MobileTabBar {...defaultProps} issueCount={5} issuesSeverity="error" />
    );
    const badge = container.querySelector(".text-destructive");
    expect(badge).toBeTruthy();
    expect(badge!.textContent).toBe("5");
  });

  it("hides badge when count is 0", () => {
    const { container } = render(
      <MobileTabBar {...defaultProps} issueCount={0} />
    );
    const badges = container.querySelectorAll(".rounded-full");
    expect(badges.length).toBe(0);
  });

  it("opens More popover when More tab is clicked", () => {
    const { getAllByRole, getByText } = render(
      <MobileTabBar {...defaultProps} reviewLogCount={12} />
    );
    const tabs = getAllByRole("tab");
    const moreTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "More panels"
    );
    fireEvent.click(moreTab!);
    expect(getByText("Review Log")).toBeTruthy();
  });

  it("calls onTogglePanel for Review Log from popover", () => {
    const onToggle = vi.fn();
    const { getAllByRole, getByText } = render(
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

  it("marks More tab as selected when overflow panel is active", () => {
    const { getAllByRole } = render(
      <MobileTabBar {...defaultProps} activePanel="reviewlog" />
    );
    const tabs = getAllByRole("tab");
    const moreTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "More panels"
    );
    expect(moreTab?.getAttribute("aria-selected")).toBe("true");
  });

  // ── spec-043 T-21 ────────────────────────────────────────────────
  it("exposes Marketplace as a link under the More popover", () => {
    const { getAllByRole, getByLabelText } = render(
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
    const { getAllByRole, getByLabelText } = render(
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
    const { getAllByRole, getByLabelText } = render(
      <MobileTabBar {...defaultProps} />
    );
    const tabs = getAllByRole("tab");
    const moreTab = tabs.find(
      (t) => t.getAttribute("aria-label") === "More panels"
    );
    fireEvent.click(moreTab!);
    const link = getByLabelText("Marketplace");
    // No digits in the Marketplace entry when count is 0.
    expect(link.textContent).not.toMatch(/\d/);
  });

  // ── spec 050 refactor / W5 ────────────────────────────────────────
  describe("monolingual mode", () => {
    it("replaces the Issues tab with Proofread", () => {
      const { container } = render(
        <MobileTabBar {...defaultProps} mode="monolingual" />
      );
      const text = container.textContent;
      expect(text).toContain("Proofread");
      expect(text).not.toContain("Issues");
    });

    it("calls onTogglePanel('proofread') when the Proofread tab is clicked", () => {
      const onToggle = vi.fn();
      const { getAllByRole } = render(
        <MobileTabBar
          {...defaultProps}
          mode="monolingual"
          onTogglePanel={onToggle}
        />
      );
      const tabs = getAllByRole("tab");
      const proofreadTab = tabs.find(
        (t) => t.getAttribute("aria-label") === "Proofread"
      );
      fireEvent.click(proofreadTab!);
      expect(onToggle).toHaveBeenCalledWith("proofread");
    });

    it("shows a primary-coloured badge with proofreadProposalCount", () => {
      const { container } = render(
        <MobileTabBar
          {...defaultProps}
          mode="monolingual"
          proofreadProposalCount={3}
        />
      );
      const badge = container.querySelector(".text-primary");
      expect(badge).toBeTruthy();
      expect(badge!.textContent).toBe("3");
    });

    it("hides the proofread badge when count is 0", () => {
      const { container } = render(
        <MobileTabBar
          {...defaultProps}
          mode="monolingual"
          proofreadProposalCount={0}
        />
      );
      const badges = container.querySelectorAll(".rounded-full");
      expect(badges.length).toBe(0);
    });
  });
});
