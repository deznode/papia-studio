import { describe, it, expect } from "vitest";
import {
  reconcileSecondary,
  promoteOnPrimaryClose,
  toggleSplit,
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
});
