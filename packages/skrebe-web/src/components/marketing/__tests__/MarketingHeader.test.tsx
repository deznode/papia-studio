// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { MarketingHeader } from "../MarketingHeader";
import { ThemeProvider } from "@/context/ThemeContext";
import { IntlHarness } from "@/test/intl";
import type { Locale } from "@/i18n/routing";

// ThemeProvider reads prefers-color-scheme at mount; jsdom has no matchMedia.
// `matches: false` pins the initial theme to light, which is what the
// "Switch to dark mode" assertion below depends on.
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

function renderHeader(locale: Locale = "en") {
  return render(
    <IntlHarness locale={locale}>
      <ThemeProvider>
        <MarketingHeader />
      </ThemeProvider>
    </IntlHarness>
  );
}

describe("MarketingHeader", () => {
  it("renders the three nav links with cross-route absolute hrefs", () => {
    renderHeader();

    // Absolute, not bare fragments — the header is a server component shared
    // by /docs*, where "#tools" would resolve to the wrong page (FR-001).
    expect(
      screen.getByRole("link", { name: "Tools" }).getAttribute("href")
    ).toBe("/#tools");
    expect(
      screen.getByRole("link", { name: "How it works" }).getAttribute("href")
    ).toBe("/#how");
    expect(
      screen.getByRole("link", { name: "Docs" }).getAttribute("href")
    ).toBe("/docs");
  });

  it("renders the wordmark linking home", () => {
    renderHeader();
    expect(
      screen.getByRole("link", { name: "Papia Studio" }).getAttribute("href")
    ).toBe("/");
  });

  it("renders the primary CTA labelled 'Open Skrebe'", () => {
    renderHeader();
    // The label is deliberately distinct from the Skrebe card's "Start
    // writing" (audit P3: three identical CTAs).
    expect(
      screen.getByRole("link", { name: "Open Skrebe" }).getAttribute("href")
    ).toBe("/skrebe");
  });

  it("gives the theme toggle a state-describing accessible name", () => {
    renderHeader();
    const toggle = screen.getByRole("button", { name: "Switch to dark mode" });
    // Tooltip and accessible name are the same string (FR-003).
    expect(toggle.getAttribute("title")).toBe("Switch to dark mode");
  });

  it("overrides the shared toggle's sidebar styling into the 32x32 bordered square", () => {
    renderHeader();
    const toggle = screen.getByRole("button", { name: "Switch to dark mode" });
    const classes = toggle.className.split(/\s+/);

    // The header passes overrides to a component whose base classes set the
    // opposite values; the square only exists because twMerge resolves each
    // conflict in the caller's favour. Assert the resolution, not the intent.
    expect(classes).toContain("h-8");
    expect(classes).toContain("w-8");
    expect(classes).toContain("border-border");
    expect(classes).toContain("p-0");
    expect(classes).toContain("text-foreground-muted");
    expect(classes).not.toContain("p-1.5");
    expect(classes).not.toContain("border-transparent");
    expect(classes).not.toContain("text-foreground-faint");
  });

  it("drops the GitHub icon link from the header", () => {
    renderHeader();
    // The design moves GitHub to the footer as a text link (T-07).
    expect(screen.queryByRole("link", { name: /github/i })).toBeNull();
  });
});

describe("MarketingHeader under /kea", () => {
  it("reads its labels from the Kriolu catalog", () => {
    renderHeader("kea");
    // Not a snapshot of the whole header: these four are the strings a Kriolu
    // visitor must not find in English (spec 068 FR-004/T-06).
    expect(screen.getByRole("link", { name: "Ferramenta" })).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Modi ki e ta funsiona" })
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Guia" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Abri Skrebe" })).toBeTruthy();
  });

  it("keeps the /kea prefix on every internal link", () => {
    renderHeader("kea");
    // The whole reason internal navigation moved off `next/link`: a reader who
    // clicks through from /kea must not land in English.
    expect(
      screen.getByRole("link", { name: "Ferramenta" }).getAttribute("href")
      // `/#tools` normalises to `/kea#tools`, not `/kea/#tools` — the landing
      // page under the prefix, then the fragment.
    ).toBe("/kea#tools");
    expect(
      screen.getByRole("link", { name: "Guia" }).getAttribute("href")
    ).toBe("/kea/docs");
    expect(
      screen.getByRole("link", { name: "Abri Skrebe" }).getAttribute("href")
    ).toBe("/kea/skrebe");
    expect(
      screen.getByRole("link", { name: "Papia Studio" }).getAttribute("href")
    ).toBe("/kea");
  });

  it("leaves the product name untranslated", () => {
    renderHeader("kea");
    expect(screen.getByRole("link", { name: "Papia Studio" })).toBeTruthy();
  });
});

describe("MarketingHeader mobile disclosure", () => {
  function openMenu() {
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
  }

  it("starts closed and exposes its state to assistive tech", () => {
    renderHeader();
    const trigger = screen.getByRole("button", { name: "Open menu" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("offers every nav link, so nothing is unreachable on a phone", () => {
    renderHeader();
    openMenu();

    const items = screen.getAllByRole("menuitem");
    // The whole point of this component: the T-21 header fix hid Tools and
    // How it works below `sm`, and they must still be reachable there.
    expect(items.map((el) => el.textContent)).toEqual([
      "Tools",
      "How it works",
      "Docs",
    ]);
    expect(items.map((el) => el.getAttribute("href"))).toEqual([
      "/#tools",
      "/#how",
      "/docs",
    ]);
  });

  it("flips its label and expanded state when open", () => {
    renderHeader();
    openMenu();
    const trigger = screen.getByRole("button", { name: "Close menu" });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("closes when a link is chosen", () => {
    renderHeader();
    openMenu();
    fireEvent.click(screen.getAllByRole("menuitem")[0]!);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("closes on Escape and returns focus to the trigger", () => {
    renderHeader();
    openMenu();
    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("menu")).toBeNull();
    // Focus must come back, or the tab order restarts from the top of the
    // document after dismissing the menu.
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Open menu" })
    );
  });

  it("closes on an outside pointer press", () => {
    renderHeader();
    openMenu();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("stays open when the press lands inside it", () => {
    renderHeader();
    openMenu();
    fireEvent.pointerDown(screen.getByRole("menu"));
    expect(screen.getByRole("menu")).toBeTruthy();
  });
});
