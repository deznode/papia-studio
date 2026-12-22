// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { renderIntl } from "@/test/intl";

vi.mock("@/hooks/useAvailableUpdates", () => ({
  useAvailableUpdates: () => ({
    rows: [],
    updates: [],
    count: 0,
    isLoading: false,
  }),
}));
vi.mock("@/hooks/useSavedCatalogUrl", () => ({
  useSavedCatalogUrl: () => null,
}));

import { NavLinks } from "../NavLinks";

afterEach(() => {
  cleanup();
  delete window.electronAPI;
});

describe("<NavLinks /> Papia entry", () => {
  it("is a coming-soon row, not a link, in a browser", () => {
    const { getAllByRole, getByText } = renderIntl(<NavLinks />);
    const hrefs = getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).not.toContain("/papia");
    expect(hrefs).toContain("/skrebe");
    const row = getByText("Papia").closest("[aria-disabled='true']");
    expect(row?.textContent).toContain("Coming soon");
  });

  it("is a link inside the desktop shell", () => {
    window.electronAPI = {
      getLoopbackToken: () => Promise.resolve("t"),
    } as unknown as typeof window.electronAPI;
    const { getAllByRole, queryByText } = renderIntl(<NavLinks />);
    const hrefs = getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toContain("/papia");
    expect(queryByText("Coming soon")).toBeNull();
  });
});
