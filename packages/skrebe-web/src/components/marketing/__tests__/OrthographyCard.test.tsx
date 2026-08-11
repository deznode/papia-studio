// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { screen, cleanup } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import { OrthographyCard } from "../OrthographyCard";
import { ORTHOGRAPHY_PAIRS } from "../content";

afterEach(cleanup);

/** The delays that split the shared 14s cycle into four 3.5s windows. */
const EXPECTED_DELAYS = ["0s", "3.5s", "7s", "10.5s"];

describe("OrthographyCard", () => {
  it("renders one pane per orthography pair", () => {
    const { container } = renderIntl(<OrthographyCard />);
    expect(container.querySelectorAll("[data-pane]")).toHaveLength(
      ORTHOGRAPHY_PAIRS.length
    );
    expect(ORTHOGRAPHY_PAIRS).toHaveLength(4);
  });

  it("renders both spellings of all four pairs", () => {
    renderIntl(<OrthographyCard />);
    for (const pair of ORTHOGRAPHY_PAIRS) {
      expect(screen.getByText(pair.printed)).toBeTruthy();
      expect(screen.getByText(pair.spoken)).toBeTruthy();
    }
  });

  it("renders each rule with its letters intact across the mono/em runs", () => {
    const { container } = renderIntl(<OrthographyCard />);
    const panes = container.querySelectorAll("[data-pane]");

    // The rule is assembled from several elements so the letters under
    // discussion can be set in mono; assert the reassembled sentence, which is
    // what a reader actually sees.
    const expected = [
      "rain — ch is never ALUPEC",
      "heart — no ç, no ã",
      "fish — x carries the sh sound",
      "thank you — final u, not o",
    ];
    expect(panes).toHaveLength(expected.length);
    expected.forEach((sentence, i) => {
      expect(panes[i]?.querySelector("p")?.textContent).toBe(sentence);
    });
  });

  it("staggers the panes across the shared cycle", () => {
    const { container } = renderIntl(<OrthographyCard />);
    const panes = container.querySelectorAll<HTMLDivElement>("[data-pane]");
    panes.forEach((pane, i) => {
      expect(pane.style.animationDelay).toBe(EXPECTED_DELAYS[i]);
    });
  });

  it("keeps the ps-pane / ps-strike contract with the reduced-motion CSS", () => {
    const { container } = renderIntl(<OrthographyCard />);
    const panes = container.querySelectorAll("[data-pane]");

    // globals.css disables the animation on `.ps-pane` and pins
    // `.ps-pane:first-child` visible. If these class names drift, reduced-motion
    // users get four invisible panes and nothing throws — so assert the names,
    // and assert the panes are the stage's only children so `:first-child`
    // still selects pane 1.
    panes.forEach((pane) => {
      expect(pane.classList.contains("ps-pane")).toBe(true);
      expect(pane.querySelector(".ps-strike")).not.toBeNull();
    });

    const stage = panes[0]?.parentElement;
    expect(stage?.children).toHaveLength(ORTHOGRAPHY_PAIRS.length);
    expect(stage?.firstElementChild).toBe(panes[0]);
  });

  it("links to the ALUPEC rules in the dictionary", () => {
    renderIntl(<OrthographyCard />);
    expect(
      screen
        .getByRole("link", { name: "The ALUPEC rules →" })
        .getAttribute("href")
    ).toBe("/dictionary");
  });
});
