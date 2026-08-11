// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  act,
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { MarketingHeader } from "../MarketingHeader";
import { ThemeProvider } from "@/context/ThemeContext";
import { IntlHarness } from "@/test/intl";
import { _resetLockCount } from "@/hooks/useBodyScrollLock";
import type { Locale } from "@/i18n/routing";

/**
 * jsdom has no matchMedia, and two consumers read it here: `ThemeProvider`
 * asks for `prefers-color-scheme` at mount, and `MobileNavMenu` subscribes to
 * a `max-width` breakpoint. They need *different* answers, so the stub
 * inspects the query — `matches: false` for the colour scheme pins the theme
 * to light, which the "Switch to dark mode" assertion depends on.
 *
 * Listeners are recorded rather than discarded so a test can fire a breakpoint
 * crossing; `crossBreakpoint()` is what stands in for a rotate or a resize.
 */
let mediaListeners: Array<() => void> = [];

function stubMatchMedia(viewportIsMobile: boolean) {
  mediaListeners = [];
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("max-width") ? viewportIsMobile : false,
      addEventListener: (_: string, cb: () => void) => {
        mediaListeners.push(cb);
      },
      removeEventListener: (_: string, cb: () => void) => {
        mediaListeners = mediaListeners.filter((l) => l !== cb);
      },
    }))
  );
}

/** Simulate the viewport crossing the `sm` boundary. */
function crossBreakpoint() {
  // `act` because this fires outside React's event system; without it the
  // state update is queued but never flushed before the assertion runs.
  act(() => {
    mediaListeners.forEach((cb) => cb());
  });
}

beforeEach(() => {
  _resetLockCount();
  stubMatchMedia(false);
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

describe("MarketingHeader control order", () => {
  it("puts the hamburger last, at the edge its drawer opens from", () => {
    renderHeader();
    const trigger = screen.getByRole("button", { name: "Open menu" });
    const nav = trigger.closest("nav")!;

    // Not a class assertion: the point is the *position* in the tab and
    // reading order, which is what a right thumb and a keyboard both follow.
    const controls = Array.from(
      nav.querySelectorAll("a, button")
    ) as HTMLElement[];
    expect(controls[controls.length - 1]).toBe(trigger);
  });

  it("hides the header CTA below sm, where the drawer carries it instead", () => {
    renderHeader();
    // Closed drawer, so exactly one "Open Skrebe" exists — the header's.
    const cta = screen.getByRole("link", { name: "Open Skrebe" });
    const classes = cta.className.split(/\s+/);
    expect(classes).toContain("hidden");
    expect(classes).toContain("sm:inline-flex");
  });
});

describe("MarketingHeader mobile disclosure", () => {
  beforeEach(() => {
    stubMatchMedia(true); // a phone viewport
  });

  function openMenu() {
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
  }

  function panel() {
    return screen.getByRole("dialog");
  }

  /**
   * The panel outlives `open` so its closing frames can play, so "closed" is
   * an eventual state. Everything that matters immediately — the scroll lock,
   * focus restoration — is asserted synchronously alongside this.
   */
  async function expectClosed() {
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), {
      timeout: 1000,
    });
  }

  it("starts closed and exposes its state to assistive tech", () => {
    renderHeader();
    const trigger = screen.getByRole("button", { name: "Open menu" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    // It opens a dialog now, not a menu — `aria-haspopup="menu"` would
    // promise arrow-key semantics the drawer does not implement.
    expect(trigger.getAttribute("aria-haspopup")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens a modal drawer, not an inline dropdown", () => {
    renderHeader();
    openMenu();

    const dialog = panel();
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    // Named from the catalog, so the drawer is not announced in English to a
    // Kriolu reader (the `ariaLabel` prop exists for exactly this).
    expect(dialog.getAttribute("aria-label")).toBe("Menu");
    // The dropdown it replaces let the page scroll behind itself.
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("offers every nav link, so nothing is unreachable on a phone", () => {
    renderHeader();
    openMenu();

    // Plain links inside the dialog, not `role="menuitem"`: that role hides
    // the link role from assistive tech.
    const items = within(panel())
      .getAllByRole("link")
      .filter((el) => el.textContent !== "Open Skrebe");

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

  it("carries the primary CTA, which the header drops at this width", () => {
    renderHeader();
    openMenu();
    const cta = within(panel()).getByRole("link", { name: "Open Skrebe" });
    // Same href and same catalog key as the header and hero CTAs — one string
    // rendered on the server and handed down, never a restated copy.
    expect(cta.getAttribute("href")).toBe("/skrebe");
  });

  it("flips its label and expanded state when open", () => {
    renderHeader();
    const nav = screen
      .getByRole("button", { name: "Open menu" })
      .closest("nav")!;
    openMenu();

    // Scoped to the header: the drawer carries a second "Close menu" control,
    // because it covers the trigger it was opened from.
    const trigger = within(nav).getByRole("button", { name: "Close menu" });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("offers a visible close control, since it covers its own trigger", async () => {
    renderHeader();
    openMenu();
    // Backdrop and Escape both close it, but neither is visible. Without this
    // the only on-screen way out is a tap on a blurred strip of page.
    fireEvent.click(
      within(panel()).getByRole("button", { name: "Close menu" })
    );
    await expectClosed();
  });

  it("closes when a link is chosen", async () => {
    renderHeader();
    openMenu();
    fireEvent.click(within(panel()).getByRole("link", { name: "Tools" }));
    await expectClosed();
  });

  it("closes when the CTA is chosen", async () => {
    renderHeader();
    openMenu();
    // The CTA arrives as server-rendered children and cannot take an onClick,
    // so the close depends on the click bubbling to its wrapper. Assert it.
    fireEvent.click(within(panel()).getByRole("link", { name: "Open Skrebe" }));
    await expectClosed();
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    renderHeader();
    openMenu();
    fireEvent.keyDown(document, { key: "Escape" });

    // Focus comes back immediately, not when the animation ends — a keyboard
    // user must not be stranded for the length of a transition.
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Open menu" })
    );
    await expectClosed();
  });

  it("closes when the backdrop is pressed", async () => {
    renderHeader();
    openMenu();
    fireEvent.click(document.querySelector(".backdrop-blur-sm")!);
    await expectClosed();
  });

  it("stays open when the press lands inside it", () => {
    renderHeader();
    openMenu();
    fireEvent.click(panel());
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("releases the scroll lock immediately, not when the animation ends", () => {
    renderHeader();
    openMenu();
    fireEvent.keyDown(document, { key: "Escape" });
    // Deliberately synchronous. The panel is still on screen sliding out, but
    // the lock keys off `open`, so the page is scrollable again at once — a
    // drawer that held it for the length of its own exit would feel stuck.
    expect(document.body.style.overflow).toBe("");
  });

  it("plays its closing frames before unmounting", () => {
    renderHeader();
    openMenu();
    expect(panel().getAttribute("data-closing")).toBe("false");

    fireEvent.keyDown(document, { key: "Escape" });

    // Still mounted, now running the reverse keyframes. Without this the panel
    // would vanish on the frame it was dismissed.
    expect(panel().getAttribute("data-closing")).toBe("true");
  });

  it("closes and unlocks scroll when the viewport crosses sm", async () => {
    renderHeader();
    openMenu();
    expect(document.body.style.overflow).toBe("hidden");

    // Rotating a phone to landscape past 640px hides the trigger via
    // `sm:hidden` — CSS, which the scroll lock does not observe. Without this
    // close the page stays frozen with nothing on screen to unfreeze it.
    crossBreakpoint();

    expect(document.body.style.overflow).toBe("");
    await expectClosed();
  });
});

describe("MarketingHeader mobile disclosure under /kea", () => {
  beforeEach(() => {
    stubMatchMedia(true);
  });

  it("names the drawer and its links from the Kriolu catalog", () => {
    renderHeader("kea");
    fireEvent.click(screen.getByRole("button", { name: "Abri menu" }));

    const dialog = screen.getByRole("dialog");
    expect(dialog.getAttribute("aria-label")).toBe("Menu");
    expect(
      within(dialog).getByRole("link", { name: "Ferramenta" })
    ).toBeTruthy();
    // The CTA reaches the client as server-rendered children; if that hand-off
    // ever regressed to a client-side lookup it would land here in English.
    expect(
      within(dialog)
        .getByRole("link", { name: "Abri Skrebe" })
        .getAttribute("href")
    ).toBe("/kea/skrebe");
  });
});
