import { describe, it, expect } from "vitest";
import {
  companionsOf,
  isValidPair,
  canBeSecondary,
  PANEL_LABELS,
  COMPANION_REASONS,
} from "@/lib/editor/panel-companions";

describe("panel-companions", () => {
  it("offers references for action panels", () => {
    expect(companionsOf("issues")).toEqual(["wordlist", "glossary"]);
    expect(companionsOf("proofread")).toEqual(["wordlist", "glossary"]);
    expect(companionsOf("reviewlog")).toEqual(["wordlist", "glossary"]);
  });

  it("offers actions for reference panels", () => {
    expect(companionsOf("glossary")).toEqual(["issues", "proofread"]);
    expect(companionsOf("wordlist")).toEqual(["issues", "proofread"]);
  });

  it("treats history as solo", () => {
    expect(companionsOf("history")).toEqual([]);
    expect(isValidPair("history", "glossary")).toBe(false);
    expect(isValidPair("glossary", "history")).toBe(false);
  });

  it("validates action+reference pairs in either role", () => {
    expect(isValidPair("issues", "glossary")).toBe(true);
    expect(isValidPair("glossary", "issues")).toBe(true);
    expect(isValidPair("issues", "proofread")).toBe(false); // action+action
    expect(isValidPair("glossary", "wordlist")).toBe(false); // reference+reference
    expect(isValidPair("issues", "issues")).toBe(false); // same panel
  });

  it("canBeSecondary is directional — reviewlog is not a valid secondary beside issues", () => {
    expect(canBeSecondary("issues", "glossary")).toBe(true);
    expect(canBeSecondary("issues", "reviewlog")).toBe(false);
  });

  it("exposes labels and reasons used by the chooser", () => {
    expect(PANEL_LABELS.wordlist).toBe("Dictionary");
    expect(PANEL_LABELS.reviewlog).toBe("Review Log");
    expect(COMPANION_REASONS.wordlist).toBe("Look up the right word");
    expect(COMPANION_REASONS.glossary).toBe("Keep terms consistent");
    expect(COMPANION_REASONS.issues).toBe("See what to fix");
    expect(COMPANION_REASONS.proofread).toBe("Apply spelling fixes");
  });
});
