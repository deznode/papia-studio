// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { screen, cleanup } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import { QUADRANTS, type Quadrant } from "@/lib/docs/types";
import type { DocListEntry } from "@/lib/docs/types";
import { QuadrantSection } from "../QuadrantSection";

afterEach(cleanup);

const LONG_DESCRIPTION =
  "A deliberately long description that runs past two lines so the test can prove nothing truncates it — the reader decides from this sentence whether the article is the one they want.";

function entry(
  quadrant: Quadrant,
  slug: string,
  title: string,
  description = "Short description."
): DocListEntry {
  return {
    quadrant,
    slug,
    frontmatter: {
      quadrant,
      title,
      description,
      order: 1,
      updated: "2026-07-29",
    },
  };
}

/** The real hub shape: 4 quadrants, 10 articles, Explanation holding one. */
const FIXTURE: Record<Quadrant, DocListEntry[]> = {
  tutorial: [
    entry("tutorial", "a", "Tutorial A"),
    entry("tutorial", "b", "Tutorial B"),
    entry("tutorial", "c", "Tutorial C"),
    entry("tutorial", "d", "Tutorial D"),
  ],
  "how-to": [
    entry("how-to", "a", "How-to A"),
    entry("how-to", "b", "How-to B"),
    entry("how-to", "c", "How-to C"),
  ],
  reference: [
    entry("reference", "a", "Reference A"),
    entry("reference", "b", "Reference B"),
  ],
  explanation: [entry("explanation", "a", "Explanation A", LONG_DESCRIPTION)],
};

function renderHub() {
  return renderIntl(
    <>
      <h1>Skrebe Docs</h1>
      {QUADRANTS.map((quadrant) => (
        <QuadrantSection
          key={quadrant}
          quadrant={quadrant}
          description={`${quadrant} tagline`}
          entries={FIXTURE[quadrant]}
        />
      ))}
    </>
  );
}

describe("Docs hub", () => {
  it("has a 1 / 4 / 10 heading structure", () => {
    const { container } = renderHub();
    // The audit found card titles were plain divs, leaving the hub with no
    // heading level under the quadrants (P2-1).
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelectorAll("h2")).toHaveLength(4);
    expect(container.querySelectorAll("h3")).toHaveLength(10);
  });

  it("makes the quadrant heading a plain heading, not a link", () => {
    const { container } = renderHub();
    for (const h2 of container.querySelectorAll("h2")) {
      expect(h2.querySelector("a")).toBeNull();
    }
  });

  it("renders long descriptions in full", () => {
    renderHub();
    const description = screen.getByText(LONG_DESCRIPTION);
    // `line-clamp-2` used to cut these off mid-sentence.
    expect(description.className).not.toContain("line-clamp");
  });

  it("pluralises the article count correctly", () => {
    renderHub();
    expect(screen.getByText("4 articles")).toBeTruthy();
    expect(screen.getByText("1 article")).toBeTruthy();
  });

  it("shows the New here box only under a single-article Explanation", () => {
    renderHub();
    expect(screen.getByText("NEW HERE")).toBeTruthy();

    cleanup();
    renderIntl(
      <QuadrantSection
        quadrant="explanation"
        description="grown up"
        entries={[
          entry("explanation", "a", "Explanation A"),
          entry("explanation", "b", "Explanation B"),
        ]}
      />
    );
    expect(screen.queryByText("NEW HERE")).toBeNull();
  });

  it("wraps each card in a single anchor covering the whole card", () => {
    const { container } = renderHub();
    const links = container.querySelectorAll("a");
    // 10 article cards + the New here box's one link.
    expect(links).toHaveLength(11);
    const first = container.querySelector("h3")?.closest("a");
    expect(first?.getAttribute("href")).toBe("/docs/tutorial/a");
  });
});
