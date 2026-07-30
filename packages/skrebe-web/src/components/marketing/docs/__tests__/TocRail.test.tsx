// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";
import { TocRail, type TocHeading } from "../TocRail";

const HEADINGS: TocHeading[] = [
  { id: "what-skrebe-is", text: "What Skrebe is" },
  { id: "the-tour", text: "The tour" },
  { id: "whats-next", text: "What's next" },
];

type ObserverCallback = (entries: IntersectionObserverEntry[]) => void;

let lastCallback: ObserverCallback | null = null;
const disconnect = vi.fn();
const observe = vi.fn();

beforeEach(() => {
  lastCallback = null;
  disconnect.mockClear();
  observe.mockClear();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: ObserverCallback) {
        lastCallback = cb;
      }
      observe = observe;
      disconnect = disconnect;
      unobserve = vi.fn();
      takeRecords = vi.fn();
    }
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("TocRail", () => {
  it("renders one link per heading with a matching href", () => {
    render(<TocRail headings={HEADINGS} editUrl="https://example.com/edit" />);
    for (const heading of HEADINGS) {
      expect(
        screen.getByRole("link", { name: heading.text }).getAttribute("href")
      ).toBe(`#${heading.id}`);
    }
  });

  it("returns null when there are no headings", () => {
    const { container } = render(
      <TocRail headings={[]} editUrl="https://example.com/edit" />
    );
    // A short article must not get an empty bordered column.
    expect(container.innerHTML).toBe("");
  });

  it("marks the intersecting heading as the current location", () => {
    render(<TocRail headings={HEADINGS} editUrl="https://example.com/edit" />);
    expect(lastCallback).not.toBeNull();

    act(() => {
      lastCallback!([
        {
          isIntersecting: true,
          target: { id: "the-tour" },
        } as unknown as IntersectionObserverEntry,
      ]);
    });

    expect(
      screen
        .getByRole("link", { name: "The tour" })
        .getAttribute("aria-current")
    ).toBe("location");
    expect(
      screen
        .getByRole("link", { name: "What Skrebe is" })
        .getAttribute("aria-current")
    ).toBeNull();
  });

  it("disconnects the observer on unmount", () => {
    const { unmount } = render(
      <TocRail headings={HEADINGS} editUrl="https://example.com/edit" />
    );
    expect(disconnect).not.toHaveBeenCalled();
    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it("links out to edit and report, both in a new tab", () => {
    render(<TocRail headings={HEADINGS} editUrl="https://example.com/edit" />);
    const edit = screen.getByRole("link", { name: "Edit this page" });
    expect(edit.getAttribute("href")).toBe("https://example.com/edit");
    expect(edit.getAttribute("rel")).toBe("noopener noreferrer");
    expect(
      screen.getByRole("link", { name: "Suggest a fix" }).getAttribute("target")
    ).toBe("_blank");
  });
});
