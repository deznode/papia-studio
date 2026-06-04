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
    // Both aria-label and visible text are "Export Markdown" post-C1 sweep.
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

describe("mobile OverflowMenu", () => {
  beforeEach(() => {
    // Re-stub matchMedia as MOBILE (matches: true for `(max-width: ...)`)
    // so `useIsMobile()` reports the mobile branch in these tests.
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );
  });

  it("renders 'Source view' item when isMonolingual && onToggleSourceView", () => {
    const onToggleSourceView = vi.fn();
    render(
      <Header
        {...minimalProps}
        mode="monolingual"
        onToggleSourceView={onToggleSourceView}
        sourceView={false}
      />
    );
    fireEvent.click(screen.getByLabelText("More actions"));
    expect(screen.getByText("Source view")).toBeTruthy();
  });

  it("does not render 'Source view' item when bilingual", () => {
    render(
      <Header
        {...minimalProps}
        mode="bilingual"
        onToggleSourceView={vi.fn()}
        sourceView={false}
      />
    );
    fireEvent.click(screen.getByLabelText("More actions"));
    expect(screen.queryByText("Source view")).toBeNull();
  });

  it("renders 'Convert to Bilingual' when mode is monolingual + onConvertMode wired", () => {
    render(
      <Header {...minimalProps} mode="monolingual" onConvertMode={vi.fn()} />
    );
    fireEvent.click(screen.getByLabelText("More actions"));
    expect(screen.getByText("Convert to Bilingual")).toBeTruthy();
    expect(screen.queryByText("Convert to Monolingual")).toBeNull();
  });

  it("renders 'Convert to Monolingual' when mode is bilingual + onConvertMode wired", () => {
    render(
      <Header {...minimalProps} mode="bilingual" onConvertMode={vi.fn()} />
    );
    fireEvent.click(screen.getByLabelText("More actions"));
    expect(screen.getByText("Convert to Monolingual")).toBeTruthy();
  });

  it("renders neither Convert item when onConvertMode is undefined (FS mode)", () => {
    render(<Header {...minimalProps} mode="monolingual" />);
    fireEvent.click(screen.getByLabelText("More actions"));
    expect(screen.queryByText(/Convert to/)).toBeNull();
  });

  it("does not render ModeChip on mobile branch", () => {
    render(
      <Header {...minimalProps} mode="monolingual" onConvertMode={vi.fn()} />
    );
    // The desktop chip exposes a button with name "Monolingual" (or
    // "Bilingual") plus the ▾ caret when interactive, and a non-button
    // <span> with role="badge" via data-testid when static. Mobile branch
    // should render neither.
    expect(screen.queryByRole("button", { name: /Monolingual/i })).toBeNull();
    expect(screen.queryByTestId("monolingual-badge")).toBeNull();
  });
});
