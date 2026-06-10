// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { describe, expect, it, beforeEach, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { SettingsDesktop } from "../SettingsDesktop";
import { SettingsProvider } from "@/context/SettingsContext";
import { ThemeProvider } from "@/context/ThemeContext";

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

function renderShell() {
  return render(
    <ThemeProvider>
      <SettingsProvider>
        <SettingsDesktop onSettingChange={() => {}} />
      </SettingsProvider>
    </ThemeProvider>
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
});
