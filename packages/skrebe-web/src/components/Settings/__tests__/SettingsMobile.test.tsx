// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { describe, expect, it, beforeEach, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { SettingsMobile } from "../SettingsMobile";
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
        <SettingsMobile onSettingChange={() => {}} />
      </SettingsProvider>
    </ThemeProvider>
  );
}

describe("SettingsMobile", () => {
  it("shows the home list with General and Power group eyebrows", () => {
    const { getByText } = renderShell();
    expect(getByText("General")).toBeTruthy();
    expect(getByText("Power")).toBeTruthy();
  });

  it("drills into a category and back", () => {
    const { getByRole, queryByText } = renderShell();
    fireEvent.click(getByRole("button", { name: /Appearance/ }));
    const back = getByRole("button", { name: /Settings/ });
    expect(back).toBeTruthy();
    fireEvent.click(back);
    expect(queryByText("Power")).toBeTruthy();
  });
});
