// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi, beforeEach } from "vitest";
import { screen, cleanup, fireEvent } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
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

/** The trigger's name is chrome, so it differs per locale. */
const TRIGGER_NAME = { en: "Language", kea: "Lingua" } as const;

function open(locale: "en" | "kea" = "en") {
  renderIntl(<LocaleSwitcher />, locale);
  fireEvent.click(screen.getByRole("button", { name: TRIGGER_NAME[locale] }));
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

  it("writes the NEXT_LOCALE cookie so a later unprefixed visit honours it", () => {
    open("en");
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Kriolu" }));
    // Cookie, not localStorage — `proxy.ts` runs before localStorage exists.
    expect(document.cookie).toContain("NEXT_LOCALE=kea");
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
