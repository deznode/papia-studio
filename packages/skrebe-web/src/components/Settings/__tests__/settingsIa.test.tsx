// @vitest-environment jsdom
import type { ReactNode } from "react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import {
  SETTINGS_CATEGORIES,
  mobileGroups,
  useCategorySubtitles,
} from "../settingsIa";
import { SettingsProvider } from "@/context/SettingsContext";
import { ThemeProvider } from "@/context/ThemeContext";

describe("settingsIa", () => {
  it("defines exactly the four redesign categories in order", () => {
    expect(SETTINGS_CATEGORIES.map((c) => c.id)).toEqual([
      "appearance",
      "editor",
      "translation",
      "advanced",
    ]);
  });

  it("tags Translation & AI with the demo badge", () => {
    const t = SETTINGS_CATEGORIES.find((c) => c.id === "translation");
    expect(t?.badge).toBe("Demo");
  });

  it("groups categories into General and Power for mobile home", () => {
    expect(mobileGroups.map((g) => g.title)).toEqual(["General", "Power"]);
    expect(mobileGroups[0]?.categoryIds).toEqual(["appearance", "editor"]);
    expect(mobileGroups[1]?.categoryIds).toEqual(["translation", "advanced"]);
  });
});

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <SettingsProvider>{children}</SettingsProvider>
    </ThemeProvider>
  );
}

describe("useCategorySubtitles", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns a non-empty subtitle string per category id", () => {
    const { result } = renderHook(() => useCategorySubtitles(), {
      wrapper: Wrapper,
    });
    expect(typeof result.current.appearance).toBe("string");
    expect(result.current.appearance.length).toBeGreaterThan(0);
    expect(typeof result.current.editor).toBe("string");
    expect(typeof result.current.translation).toBe("string");
    expect(typeof result.current.advanced).toBe("string");
  });
});
