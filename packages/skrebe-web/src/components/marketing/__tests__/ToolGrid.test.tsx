// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { ToolGrid } from "../ToolGrid";
import { TOOLS } from "../tools";

afterEach(cleanup);

describe("ToolGrid", () => {
  it("emits a non-empty inline transform on every card so scatter renders", () => {
    const { container } = render(<ToolGrid />);
    const cards =
      container.querySelectorAll<HTMLDivElement>("[data-tool-card]");
    expect(cards).toHaveLength(TOOLS.length);
    for (const card of cards) {
      expect(card.style.transform).not.toBe("");
      expect(card.style.transform).toMatch(
        /translate.*rotate|rotate.*translate/
      );
    }
  });
});
