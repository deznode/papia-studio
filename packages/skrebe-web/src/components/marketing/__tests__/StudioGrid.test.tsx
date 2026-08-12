// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { screen, cleanup } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import { StudioGrid } from "../StudioGrid";
import { FEATURED_TOOLS, SUPPORTING_TOOLS } from "../tools";

afterEach(cleanup);

describe("StudioGrid", () => {
  it("renders the two tiers at their designed counts", () => {
    const { container } = renderIntl(<StudioGrid />);
    expect(container.querySelectorAll("[data-tool-card]")).toHaveLength(2);
    expect(container.querySelectorAll("[data-tool-row]")).toHaveLength(4);
    expect(FEATURED_TOOLS).toHaveLength(2);
    expect(SUPPORTING_TOOLS).toHaveLength(4);
  });

  it("badges Skrebe as the flagship", () => {
    renderIntl(<StudioGrid />);
    expect(screen.getByText("FLAGSHIP")).toBeTruthy();
  });

  it("gives each tool a distinct action label", () => {
    renderIntl(<StudioGrid />);
    // The audit found three identical "Open Skrebe" CTAs (P3). The header and
    // hero keep that label; every card here must say something else.
    expect(screen.getByRole("link", { name: "Start writing" })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Browse →" })).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Install →" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Open Skrebe" })).toBeNull();
  });

  describe("Papia ASR is presented as unreleased", () => {
    // The launch-readiness audit's P0-2: the cloud endpoint 404s and "offline"
    // means running a Python server on localhost, but the card carried a
    // "Start talking" CTA. A visitor arriving from a social link clicked
    // straight into a dead tool — the same failure UX-001 was raised to
    // prevent, one surface over.
    it("offers no way to click into the tool", () => {
      const { container } = renderIntl(<StudioGrid />);
      expect(screen.queryByRole("link", { name: "Start talking" })).toBeNull();
      expect(container.querySelector('a[href="/papia"]')).toBeNull();
    });

    it("marks the card coming soon", () => {
      renderIntl(<StudioGrid />);
      expect(screen.getByText("Coming soon")).toBeTruthy();
    });

    it("does not claim the tool works today", () => {
      renderIntl(<StudioGrid />);
      const card = document.querySelector('[data-tool-card="papia-asr"]');
      expect(card).toBeTruthy();
      // "offline, on your own machine" read as a shipped capability.
      expect(card?.textContent).not.toMatch(/offline/i);
    });

    it("keeps the card itself, so the studio still reads as a suite", () => {
      const { container } = renderIntl(<StudioGrid />);
      expect(
        container.querySelector('[data-tool-card="papia-asr"]')
      ).toBeTruthy();
    });
  });

  it("renders the CLI install command as a command, not a link", () => {
    const { container } = renderIntl(<StudioGrid />);
    const code = container.querySelector("code");
    expect(code?.textContent).toBe("npm i -g @papia/text-cli");
    expect(code?.closest("a")).toBeNull();
  });

  it("sends external actions to a new tab with rel protection", () => {
    renderIntl(<StudioGrid />);
    const install = screen.getByRole("link", { name: "Install →" });
    expect(install.getAttribute("target")).toBe("_blank");
    expect(install.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("no longer rotates or scatters any element", () => {
    const { container } = renderIntl(<StudioGrid />);
    // P2-3: the old ToolGrid gave every card an inline rotate/translate, which
    // read as decoration rather than affordance. Nothing here may carry one.
    for (const el of container.querySelectorAll<HTMLElement>("*")) {
      expect(el.style.transform).toBe("");
    }
  });

  it("keeps the ps-bar contract with the reduced-motion CSS", () => {
    const { container } = renderIntl(<StudioGrid />);
    const bars = container.querySelectorAll(".ps-bar");
    // globals.css stops the animation on `.ps-bar`; a rename would leave the
    // meter pulsing for users who asked it not to, with nothing failing.
    expect(bars).toHaveLength(6);
    expect(
      container.querySelectorAll<HTMLElement>(".ps-bar.bg-accent")
    ).toHaveLength(1);
  });
});
