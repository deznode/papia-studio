// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { describe, expect, it, beforeEach, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { SettingsDesktop } from "../SettingsDesktop";
import { SettingsProvider } from "@/context/SettingsContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { IntlHarness } from "@/test/intl";

beforeEach(() => {
  document.body.replaceChildren();
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
  );
});

// The intl provider mirrors `(app)/layout.tsx`. Sections that navigate —
// MarketplaceSection (`useRouter`) and DictionarySection (`Link`), both from
// `@/i18n/navigation` — throw without it once their category is opened.
function renderShell() {
  return render(
    <IntlHarness>
      <ThemeProvider>
        <SettingsProvider>
          <SettingsDesktop onSettingChange={() => {}} />
        </SettingsProvider>
      </ThemeProvider>
    </IntlHarness>
  );
}

describe("SettingsDesktop", () => {
  it("renders the rail nav with all four categories, Appearance active by default", () => {
    const { getByRole } = renderShell();
    expect(
      getByRole("button", { name: /Appearance/ }).getAttribute("aria-current")
    ).toBe("page");
    expect(getByRole("button", { name: /Editor & quality/ })).toBeTruthy();
    expect(getByRole("button", { name: /Translation & AI/ })).toBeTruthy();
    expect(getByRole("button", { name: /Advanced/ })).toBeTruthy();
  });

  it("switches the active category when a nav item is clicked", () => {
    const { getByRole } = renderShell();
    fireEvent.click(getByRole("button", { name: /Advanced/ }));
    expect(
      getByRole("button", { name: /Advanced/ }).getAttribute("aria-current")
    ).toBe("page");
  });

  it.each(["Editor & quality", "Translation & AI"])(
    "renders the %s category, whose sections navigate locale-aware",
    (category) => {
      const { getByRole } = renderShell();
      fireEvent.click(getByRole("button", { name: new RegExp(category) }));
      expect(
        getByRole("button", { name: new RegExp(category) }).getAttribute(
          "aria-current"
        )
      ).toBe("page");
    }
  );
});
