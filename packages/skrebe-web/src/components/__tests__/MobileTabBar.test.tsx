// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { MobileTabBar } from "../MobileTabBar";

afterEach(cleanup);

const defaultProps = {
  activePanel: "none" as const,
  onTogglePanel: vi.fn(),
  issueCount: 0,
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
});
