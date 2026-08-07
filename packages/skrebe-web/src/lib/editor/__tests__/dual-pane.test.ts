import { describe, it, expect } from "vitest";
import {
  reconcileSecondary,
  promoteOnPrimaryClose,
  toggleSplit,
  isPanelVisible,
} from "@/lib/editor/dual-pane";

describe("dual-pane transitions", () => {
  describe("toggleSplit", () => {
    it("opens the chooser when nothing is beside", () => {
      expect(toggleSplit(null)).toBe("__choose");
    });
    it("closes the secondary (panel or chooser) when one is open", () => {
      expect(toggleSplit("glossary")).toBe(null);
      expect(toggleSplit("__choose")).toBe(null);
    });
  });

  describe("reconcileSecondary (primary changed)", () => {
    it("keeps a still-compatible secondary", () => {
      expect(reconcileSecondary("proofread", "glossary")).toBe("glossary");
    });
    it("drops a now-incompatible secondary", () => {
      // new primary glossary is a reference; glossary secondary would be ref+ref
      expect(reconcileSecondary("glossary", "wordlist")).toBe(null);
    });
    it("drops the secondary when the new primary equals it", () => {
      expect(reconcileSecondary("glossary", "glossary")).toBe(null);
    });
    it("drops the chooser when the new primary cannot pair (history)", () => {
      expect(reconcileSecondary("history", "__choose")).toBe(null);
    });
    it("keeps the chooser when the new primary can still pair", () => {
      expect(reconcileSecondary("issues", "__choose")).toBe("__choose");
    });
    it("passes through null/none", () => {
      expect(reconcileSecondary("issues", null)).toBe(null);
      expect(reconcileSecondary("none", "glossary")).toBe(null);
    });
  });

  describe("promoteOnPrimaryClose", () => {
    it("promotes a real secondary panel to primary, clearing secondary", () => {
      expect(promoteOnPrimaryClose("glossary")).toEqual({
        primary: "glossary",
        secondary: null,
      });
    });
    it("closes everything when the secondary is the chooser or empty", () => {
      expect(promoteOnPrimaryClose("__choose")).toEqual({
        primary: "none",
        secondary: null,
      });
      expect(promoteOnPrimaryClose(null)).toEqual({
        primary: "none",
        secondary: null,
      });
    });
  });

  describe("isPanelVisible", () => {
    // Reading only the primary slot is what shipped the "panel rendered twice,
    // side by side" defect: a panel docked as the secondary was judged closed,
    // promoted to primary, and the secondary still held it.
    it("sees a panel in the primary slot", () => {
      expect(isPanelVisible("issues", "issues", null)).toBe(true);
    });

    it("sees a panel docked as the secondary", () => {
      expect(isPanelVisible("issues", "glossary", "issues")).toBe(true);
    });

    it("reports a panel that is nowhere on screen", () => {
      expect(isPanelVisible("issues", "glossary", "proofread")).toBe(false);
      expect(isPanelVisible("issues", "none", null)).toBe(false);
    });

    it("does not mistake the chooser placeholder for a panel", () => {
      expect(isPanelVisible("issues", "glossary", "__choose")).toBe(false);
    });

    it("answers for proofread the same way", () => {
      // The bilingual AI Draft and whole-doc proofread paths share this.
      expect(isPanelVisible("proofread", "glossary", "proofread")).toBe(true);
      expect(isPanelVisible("proofread", "issues", null)).toBe(false);
    });
  });
});
