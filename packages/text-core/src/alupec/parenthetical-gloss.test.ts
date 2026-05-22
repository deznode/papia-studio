import { describe, it, expect } from "vitest";
import {
  PARENTHETICAL_JARGON,
  isParentheticalGloss,
} from "./parenthetical-gloss.js";

/**
 * Locate the position of `token` in `text` and call `isParentheticalGloss`
 * with the (start, end) range of the first occurrence. Helper for tests
 * that read more naturally as `at(text, "chain")` instead of carrying
 * offsets around.
 */
function at(text: string, token: string): boolean {
  const idx = text.indexOf(token);
  if (idx < 0) throw new Error(`token ${token} not found in: ${text}`);
  return isParentheticalGloss(text, idx, idx + token.length);
}

describe("isParentheticalGloss", () => {
  describe("PARENTHETICAL_JARGON allowlist", () => {
    for (const word of [
      "chain",
      "cache",
      "change",
      "channel",
      "chunk",
      "chart",
      "check",
    ]) {
      it(`contains \`${word}\``, () => {
        expect(PARENTHETICAL_JARGON.has(word)).toBe(true);
      });
    }
  });

  describe("Returns true for translation glosses", () => {
    it("enkadea (chain)", () => {
      expect(at("Bo pode enkadea (chain) vários métodus.", "chain")).toBe(true);
    });

    it("kade (cache) ta funsiona", () => {
      expect(at("kade (cache) ta funsiona dipos.", "cache")).toBe(true);
    });

    it("muda (change) na meiu di operason", () => {
      expect(at("muda (change) na meiu di operason.", "change")).toBe(true);
    });

    it("tolerates trailing punctuation inside parens — `(chain.)`", () => {
      expect(at("Bo pode enkadea (chain.) vários métodus.", "chain")).toBe(
        true
      );
    });
  });

  describe("Returns false for non-gloss contexts", () => {
    it("ordinary `chiga` (not in jargon list)", () => {
      expect(at("El chiga sedo na merkadu.", "chiga")).toBe(false);
    });

    it("standalone `(chain)` with no preceding Kriolu word", () => {
      expect(at("(chain) sta sodi pa simenti.", "chain")).toBe(false);
    });

    it("standalone uppercase brand `(Chrome)` is not a gloss", () => {
      // `Chrome` is not in PARENTHETICAL_JARGON, so this returns false on
      // the first check.
      expect(at("(Chrome) e un brouzer.", "Chrome")).toBe(false);
    });

    it("preceding word is uppercase — not gloss-like", () => {
      // Uppercase preceding context suggests this is not a Kriolu→English
      // gloss but possibly a list or heading. We pessimize: false.
      expect(at("Merge (chain) Disionárius.", "chain")).toBe(false);
    });
  });

  describe("Edge cases", () => {
    it("returns false at start-of-string with no preceding word", () => {
      expect(at("(chain) e un komandu.", "chain")).toBe(false);
    });

    it("returns false when the parenthetical has multiple tokens", () => {
      // `(chain pa kel)` — even though `chain` is the gloss candidate, the
      // parenthetical contains more than the single jargon word.
      expect(at("enkadea (chain pa kel) métodus.", "chain")).toBe(false);
    });

    it("returns false when there is no closing `)`", () => {
      expect(at("enkadea (chain métodus.", "chain")).toBe(false);
    });

    it("returns false when there is a nested `(` before `)`", () => {
      expect(at("enkadea (chain (nested) métodus).", "chain")).toBe(false);
    });
  });
});
