// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { screen, cleanup, fireEvent } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import { DocsSearchShell, type SearchEntry } from "../DocsSearchShell";

afterEach(cleanup);

const ENTRIES: SearchEntry[] = [
  {
    title: "Try Skrebe in 60 seconds",
    description: "The shortest path from nothing to Kriolu on screen.",
    quadrant: "tutorial",
    href: "/docs/tutorial/try-skrebe-in-60-seconds",
  },
  {
    title: "Set up your own API key (BYOK)",
    description: "Bring your own Gemini credentials.",
    quadrant: "how-to",
    href: "/docs/how-to/setup-byok",
  },
  {
    title: "Why monolingual is first-class",
    description: "The reasoning behind proofread mode.",
    quadrant: "explanation",
    href: "/docs/explanation/why-monolingual-is-first-class",
  },
];

function renderShell() {
  return renderIntl(
    <DocsSearchShell entries={ENTRIES} header={<h1>Skrebe Docs</h1>}>
      <div data-testid="quadrant-grid">the quadrants</div>
    </DocsSearchShell>
  );
}

function type(value: string) {
  fireEvent.change(screen.getByRole("searchbox", { name: "Search the docs" }), {
    target: { value },
  });
}

describe("DocsSearchShell", () => {
  it("renders the server-rendered quadrant grid while the query is empty", () => {
    renderShell();
    expect(screen.getByTestId("quadrant-grid")).toBeTruthy();
  });

  it("filters by title and replaces the grid with results", () => {
    renderShell();
    type("60 seconds");

    expect(screen.queryByTestId("quadrant-grid")).toBeNull();
    expect(screen.getByText("Try Skrebe in 60 seconds")).toBeTruthy();
    expect(screen.queryByText("Set up your own API key (BYOK)")).toBeNull();
  });

  it("filters by description too, not just title", () => {
    renderShell();
    // "Gemini" appears only in a description; a title-only filter would miss it.
    type("gemini");
    expect(screen.getByText("Set up your own API key (BYOK)")).toBeTruthy();
    expect(screen.queryByText("Try Skrebe in 60 seconds")).toBeNull();
  });

  it("is case-insensitive", () => {
    renderShell();
    type("SKREBE");
    expect(screen.getByText("Try Skrebe in 60 seconds")).toBeTruthy();
  });

  it("announces the result count", () => {
    renderShell();
    type("the");
    const count = screen.getByText(/results?$/);
    expect(count.getAttribute("aria-live")).toBe("polite");
  });

  it("says so when nothing matches, rather than rendering a blank region", () => {
    renderShell();
    type("zzzznothing");
    expect(screen.getByText(/No articles match/)).toBeTruthy();
    expect(screen.getByText(/^0 results$/)).toBeTruthy();
  });

  it("focuses the field on '/' without typing the slash", () => {
    renderShell();
    const input = screen.getByRole("searchbox", { name: "Search the docs" });
    expect(document.activeElement).not.toBe(input);

    const event = new KeyboardEvent("keydown", {
      key: "/",
      bubbles: true,
      cancelable: true,
    });
    document.body.dispatchEvent(event);

    expect(document.activeElement).toBe(input);
    expect(event.defaultPrevented).toBe(true);
    expect((input as HTMLInputElement).value).toBe("");
  });

  it("does not hijack '/' while the user is already typing in a field", () => {
    renderShell();
    const input = screen.getByRole("searchbox", { name: "Search the docs" });
    input.focus();

    const event = new KeyboardEvent("keydown", {
      key: "/",
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(event);

    // Left alone, so the slash reaches the field as a character.
    expect(event.defaultPrevented).toBe(false);
  });

  it("clears the query on Escape and restores the grid", () => {
    renderShell();
    type("60 seconds");
    expect(screen.queryByTestId("quadrant-grid")).toBeNull();

    const input = screen.getByRole("searchbox", { name: "Search the docs" });
    input.focus();
    fireEvent.keyDown(input, { key: "Escape" });

    expect(screen.getByTestId("quadrant-grid")).toBeTruthy();
  });
});
