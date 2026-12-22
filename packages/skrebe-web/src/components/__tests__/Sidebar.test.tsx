// @vitest-environment jsdom
/**
 * Sidebar tests — focus on the spec-043 T-21 deltas: the Marketplace nav
 * item appears, and the update-count badge surfaces when
 * `useAvailableUpdates` reports a non-zero count.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { renderIntl } from "@/test/intl";

const availableUpdatesMock = vi.fn();
vi.mock("@/hooks/useAvailableUpdates", () => ({
  useAvailableUpdates: () => availableUpdatesMock(),
}));

// Stub out the saved-catalog-URL read so the test environment doesn't
// require IndexedDB (settingsService → userPreferencesService → Dexie).
vi.mock("@/hooks/useSavedCatalogUrl", () => ({
  useSavedCatalogUrl: () => "https://example.test/catalog.json",
}));

vi.mock("@/context/ThemeContext", async () => ({
  useTheme: () => ({
    theme: "light",
    setTheme: vi.fn(),
    brandTheme: "default",
    setBrandTheme: vi.fn(),
  }),
}));

vi.mock("@/components/UserMenu", () => ({
  UserMenu: () => null,
}));

vi.mock("@/components/ThemeToggle", () => ({
  ThemeToggle: () => null,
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

import { Sidebar } from "../Sidebar";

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

function renderSidebar(opts: { collapsed?: boolean } = {}) {
  return renderIntl(
    <Sidebar
      activeBundleId={null}
      onNewBundle={vi.fn()}
      onGoHome={vi.fn()}
      isCollapsed={opts.collapsed ?? false}
      onToggleCollapse={vi.fn()}
    >
      <div data-testid="body">body</div>
    </Sidebar>
  );
}

describe("<Sidebar /> nav items (T-21)", () => {
  it("includes a Marketplace link in expanded mode", () => {
    const { getAllByRole } = renderSidebar();
    const links = getAllByRole("link");
    const marketplace = links.find(
      (a) => a.getAttribute("href") === "/marketplace"
    );
    expect(marketplace).toBeTruthy();
    expect(marketplace?.textContent).toMatch(/marketplace/i);
  });

  it("includes a Dictionary link in expanded mode", () => {
    const { getAllByRole } = renderSidebar();
    const links = getAllByRole("link");
    const dictionary = links.find(
      (a) => a.getAttribute("href") === "/dictionary"
    );
    expect(dictionary).toBeTruthy();
  });

  it("orders Dictionary between Papia and Marketplace in expanded mode", () => {
    const { container } = renderSidebar();
    const text = container.textContent ?? "";
    const papia = text.indexOf("Papia");
    const dict = text.indexOf("Dictionary");
    const market = text.indexOf("Marketplace");
    expect(papia).toBeGreaterThanOrEqual(0);
    expect(dict).toBeGreaterThan(papia);
    expect(market).toBeGreaterThan(dict);
  });

  it("marks Papia as coming soon, not a link, in a browser", () => {
    const { getAllByRole, getByText } = renderSidebar();
    const hrefs = getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).not.toContain("/papia");
    const row = getByText("Papia").closest("[aria-disabled='true']");
    expect(row?.textContent).toContain("Coming soon");
  });

  it("keeps Papia as a link inside the desktop shell", () => {
    window.electronAPI = {
      getLoopbackToken: () => Promise.resolve("t"),
    } as unknown as typeof window.electronAPI;
    try {
      const { getAllByRole, queryByText } = renderSidebar();
      const hrefs = getAllByRole("link").map((a) => a.getAttribute("href"));
      expect(hrefs).toContain("/papia");
      expect(queryByText("Coming soon")).toBeNull();
    } finally {
      delete window.electronAPI;
    }
  });

  it("renders no update badge when count is 0", () => {
    const { getAllByRole } = renderSidebar();
    const links = getAllByRole("link");
    const marketplace = links.find(
      (a) => a.getAttribute("href") === "/marketplace"
    )!;
    // No numeric badge present.
    expect(marketplace.textContent).not.toMatch(/\d/);
  });

  it("renders an update-count badge on Marketplace when count > 0 (expanded)", () => {
    availableUpdatesMock.mockReturnValue({
      rows: [],
      updates: [],
      count: 3,
      isLoading: false,
    });
    const { getAllByRole } = renderSidebar();
    const links = getAllByRole("link");
    const marketplace = links.find(
      (a) => a.getAttribute("href") === "/marketplace"
    )!;
    expect(marketplace.textContent).toContain("3");
  });

  it("renders an update-count badge on Marketplace when count > 0 (collapsed)", () => {
    availableUpdatesMock.mockReturnValue({
      rows: [],
      updates: [],
      count: 7,
      isLoading: false,
    });
    const { getAllByRole } = renderSidebar({ collapsed: true });
    const links = getAllByRole("link");
    const marketplace = links.find(
      (a) => a.getAttribute("href") === "/marketplace"
    )!;
    expect(marketplace.textContent).toContain("7");
  });

  it("clamps badge to 99+ when count > 99", () => {
    availableUpdatesMock.mockReturnValue({
      rows: [],
      updates: [],
      count: 150,
      isLoading: false,
    });
    const { getAllByRole } = renderSidebar();
    const links = getAllByRole("link");
    const marketplace = links.find(
      (a) => a.getAttribute("href") === "/marketplace"
    )!;
    expect(marketplace.textContent).toContain("99+");
  });
});
