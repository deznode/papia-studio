// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import type { DocumentBundle } from "@papia/text-core";
import { Header } from "../Header";

// useIsMobile() relies on window.matchMedia, which jsdom does not implement.
// Stub it to a desktop-shaped MQL so the Header always renders its desktop
// layout in these tests.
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
  cleanup();
  vi.unstubAllGlobals();
});

/**
 * Minimal DocumentBundle stub for header smoke tests. Matches the shape
 * FsAdapter.create() produces in Task 1 — only the fields the Header
 * actually reads (title, meta) need to be real.
 */
function makeBundle(
  overrides: Partial<DocumentBundle["meta"]> = {}
): DocumentBundle {
  const now = new Date().toISOString();
  return {
    version: "0.3",
    meta: {
      id: "test-id",
      title: "Test doc",
      createdAt: now,
      updatedAt: now,
      dialect_preference: "general",
      fileExtension: "md",
      targetLanguage: "kea",
      ...overrides,
    },
    reviewLog: [],
    versions: [],
  } as unknown as DocumentBundle;
}

const minimalProps = {
  bundle: makeBundle(),
  onTitleChange: () => {},
  onSave: () => {},
  onExport: () => {},
  variant: "Sotavento" as const,
  onVariantChange: () => {},
  saveStatus: "idle" as const,
};

describe("Header — mode chip", () => {
  it("renders the mode chip as a clickable button when onConvertMode is provided", () => {
    const onConvertMode = vi.fn();
    render(
      <Header
        {...minimalProps}
        mode="bilingual"
        onConvertMode={onConvertMode}
      />
    );
    const chip = screen.getByRole("button", { name: /bilingual/i });
    expect(chip.tagName).toBe("BUTTON");
    fireEvent.click(chip);
    // Menu opens — ModeConvertMenu renders role="menu"
    expect(screen.getByRole("menu")).toBeTruthy();
  });

  it("renders the mode chip as a static badge when onConvertMode is omitted (FS mode)", () => {
    render(<Header {...minimalProps} mode="monolingual" />);
    expect(screen.queryByRole("button", { name: /monolingual/i })).toBeNull();
    expect(screen.getByTestId("monolingual-badge")).toBeTruthy();
  });
});
