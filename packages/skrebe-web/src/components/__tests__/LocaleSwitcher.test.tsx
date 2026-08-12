// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi, beforeEach } from "vitest";
import { screen, cleanup, fireEvent } from "@testing-library/react";
import { renderIntl, CATALOGS } from "@/test/intl";
import { routing, type Locale } from "@/i18n/routing";
import { LocaleSwitcher } from "../LocaleSwitcher";

/**
 * `usePathname`/`useRouter` come from next-intl's navigation, which needs a
 * real Next router at runtime. The switcher's contract is what it *asks* the
 * router for — the path and the locale — so the router is mocked and the call
 * asserted.
 */
const replace = vi.fn();

vi.mock("@/i18n/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/i18n/navigation")>();
  return {
    ...actual,
    usePathname: () => "/dictionary",
    useRouter: () => ({ replace, push: vi.fn() }),
  };
});

beforeEach(() => {
  replace.mockClear();
  // Each test starts with no locale cookie.
  document.cookie = "NEXT_LOCALE=;path=/;max-age=0";
});

afterEach(cleanup);

/**
 * The trigger's name is chrome, so it differs per locale — read from the
 * catalog under test rather than restated, which would be a third copy of a
 * string `en.json`/`kea.json` already own.
 */
const triggerName = (locale: Locale) =>
  CATALOGS[locale].localeSwitcher.label as string;

function open(locale: Locale = routing.defaultLocale) {
  renderIntl(<LocaleSwitcher />, locale);
  fireEvent.click(screen.getByRole("button", { name: triggerName(locale) }));
}

describe("LocaleSwitcher", () => {
  it("names each language in its own language, not the active one", () => {
    open("kea");
    // Under Kriolu the menu must still read "English", not a translation of
    // it — a reader looking for their language scans for its own name.
    expect(screen.getByRole("menuitemradio", { name: "English" })).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: "Kriolu" })).toBeTruthy();
  });

  it("labels the trigger in the active locale", () => {
    cleanup();
    renderIntl(<LocaleSwitcher />, "kea");
    // The control's *name* is chrome, so it does translate — unlike the
    // language names inside it.
    const trigger = screen.getByRole("button", { name: "Lingua" });
    // Accessible name and tooltip are one string (the ThemeToggle invariant).
    expect(trigger.getAttribute("title")).toBe("Lingua");
  });

  it("marks the active locale as checked", () => {
    open("kea");
    expect(
      screen
        .getByRole("menuitemradio", { name: "Kriolu" })
        .getAttribute("aria-checked")
    ).toBe("true");
    expect(
      screen
        .getByRole("menuitemradio", { name: "English" })
        .getAttribute("aria-checked")
    ).toBe("false");
  });

  it("preserves the current path when switching", () => {
    open("en");
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Kriolu" }));
    // `/dictionary` → `/kea/dictionary`, not `/kea`. The whole point: a reader
    // switching language stays on the page they were reading.
    expect(replace).toHaveBeenCalledWith("/dictionary", { locale: "kea" });
  });

  it("persists the choice for long enough to matter on a later visit", () => {
    // The cookie itself is written by next-intl: `createNavigation`'s `replace`
    // calls `syncLocaleCookie(routing.localeCookie, …)` before navigating, and
    // the delegation is asserted above. What is ours to get wrong is the
    // *config* — next-intl defaults to a **session** cookie, which would make a
    // bare `papia.studio` link opened next week fall back to English and defeat
    // ADR-0033 §3.
    expect(routing.localeCookie).toMatchObject({
      name: "NEXT_LOCALE",
      maxAge: 60 * 60 * 24 * 365,
    });
    // Cookie, not localStorage — `proxy.ts` runs before localStorage exists.
  });

  it("closes the menu once a language is chosen", () => {
    open("en");
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Kriolu" }));
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("exposes its open state to assistive tech", () => {
    renderIntl(<LocaleSwitcher />);
    const trigger = screen.getByRole("button", { name: "Language" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("closes on Escape and returns focus to the trigger", () => {
    open("en");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Language" })
    );
  });

  it("closes on an outside pointer press", () => {
    open("en");
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("carries a visible focus ring and no raw --primary token", () => {
    renderIntl(<LocaleSwitcher />);
    const trigger = screen.getByRole("button", { name: "Language" });
    const classes = trigger.className;
    // Focus must never be signalled by colour alone (FR-021), and spec 065
    // left four raw `--primary` nodes as UX-020 — this must not be a fifth.
    expect(classes).toContain("focus-visible:ring-2");
    expect(classes).toContain("focus-visible:ring-ring");
    expect(classes).not.toContain("--primary");
  });
});
