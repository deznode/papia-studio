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

  it("shows the Check button in monolingual mode (spec 2026-06-03 D3)", () => {
    render(
      <Header {...minimalProps} mode="monolingual" onRunChecks={vi.fn()} />
    );
    expect(screen.getByRole("button", { name: /check/i })).toBeTruthy();
  });

  it("Check button has a tooltip", () => {
    render(
      <Header {...minimalProps} mode="monolingual" onRunChecks={vi.fn()} />
    );
    const checkBtn = screen.getByRole("button", { name: /check/i });
    expect(checkBtn.getAttribute("title")).toBe("Run ALUPEC + glossary checks");
  });

  it("shows the Proofread action in bilingual mode (spec 2026-06-03 D3)", () => {
    render(
      <Header
        {...minimalProps}
        mode="bilingual"
        proofreadAction={<button>Proofread</button>}
      />
    );
    expect(screen.getByRole("button", { name: /proofread/i })).toBeTruthy();
  });

  it("Export button shows 'Export' in both modes (no 'Save & share' variant)", () => {
    const { rerender } = render(<Header {...minimalProps} mode="bilingual" />);
    // Use accessible name (aria-label "Export Markdown" or visible "Export")
    expect(screen.getByRole("button", { name: /^export/i })).toBeTruthy();
    // Should NOT find a "Save & share" button anywhere
    expect(screen.queryByText(/save & share/i)).toBeNull();

    rerender(<Header {...minimalProps} mode="monolingual" />);
    expect(screen.getByRole("button", { name: /^export/i })).toBeTruthy();
    expect(screen.queryByText(/save & share/i)).toBeNull();
  });

  it("Export button has a tooltip", () => {
    render(<Header {...minimalProps} mode="bilingual" />);
    const exportBtn = screen.getByRole("button", { name: /^export/i });
    expect(exportBtn.getAttribute("title")).toBe("Download as Markdown");
  });

  it("keeps the dropdown open while the destructive ConfirmDialog is up (outside-click veto)", () => {
    // Regression for the over-broad `role="dialog"` veto fix:
    // - Old code vetoed dropdown close whenever ANY [role=dialog] existed
    //   (ProofreadPopover used to wedge it open).
    // - New contract gates on `pendingDestructive` echoed up from
    //   ModeConvertMenu. So: opening the chip, opening the destructive
    //   dialog, then firing pointerdown on the body MUST keep the
    //   dropdown (menu) mounted — because dismissing it would unmount
    //   the dialog mid-decision.
    render(
      <Header {...minimalProps} mode="bilingual" onConvertMode={vi.fn()} />
    );
    fireEvent.click(screen.getByRole("button", { name: /bilingual/i }));
    expect(screen.getByRole("menu")).toBeTruthy();

    // Click Monolingual to open the destructive ConfirmDialog.
    fireEvent.click(
      screen.getByRole("menuitemradio", { name: /monolingual/i })
    );
    expect(screen.getByRole("dialog")).toBeTruthy();

    // Pointer-down on the body — should NOT close the dropdown because
    // the destructive dialog is up.
    fireEvent.pointerDown(document.body);

    // Menu is still mounted; dialog is still up.
    expect(screen.queryByRole("menu")).not.toBeNull();
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });
});
