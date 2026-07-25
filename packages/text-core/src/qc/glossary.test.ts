/**
 * GlossaryCheck Tests
 *
 * Tests for glossary terminology enforcement across
 * must, should, and avoid policies.
 */

import { describe, it, expect } from "vitest";
import { GlossaryCheck } from "./glossary.js";
import type { GlossaryEntry } from "../glossary.js";
import type { CheckContext } from "./types.js";

function makeContext(
  source: string,
  target: string,
  glossary: GlossaryEntry[]
): CheckContext {
  return { source, target, glossary };
}

function makeEntry(
  overrides: Partial<GlossaryEntry> &
    Pick<GlossaryEntry, "source" | "targets" | "policy">
): GlossaryEntry {
  return {
    id: overrides.id ?? "test-entry",
    ...overrides,
  };
}

describe("GlossaryCheck", () => {
  const check = new GlossaryCheck();

  describe("empty glossary", () => {
    it("returns no annotations with empty glossary", () => {
      const result = check.run(makeContext("hello world", "ola mundu", []));
      expect(result).toHaveLength(0);
    });

    it("returns no annotations with undefined glossary", () => {
      const result = check.run({ source: "hello", target: "ola" });
      expect(result).toHaveLength(0);
    });
  });

  describe("must policy", () => {
    const entry = makeEntry({
      source: "water",
      targets: ["agu", "aga"],
      policy: "must",
    });

    it("produces no annotation when preferred target is present", () => {
      const result = check.run(
        makeContext("water is life", "agu e vida", [entry])
      );
      expect(result).toHaveLength(0);
    });

    it("produces no annotation when any accepted target is present", () => {
      const result = check.run(
        makeContext("water is life", "aga e vida", [entry])
      );
      expect(result).toHaveLength(0);
    });

    it("produces error when source present but no target translation", () => {
      const result = check.run(
        makeContext("water is life", "likidu e vida", [entry])
      );
      expect(result).toHaveLength(1);
      expect(result[0]!.severity).toBe("error");
      expect(result[0]!.rule_id).toBe("GLOSSARY_MUST_test-entry");
    });

    it("uses document-level sentinel position (0,0) for must violations", () => {
      const result = check.run(
        makeContext("water is life", "likidu e vida", [entry])
      );
      expect(result[0]!.range.start).toBe(0);
      expect(result[0]!.range.end).toBe(0);
    });

    it("produces no annotation when source term is absent", () => {
      const result = check.run(
        makeContext("fire is hot", "fogu e kenti", [entry])
      );
      expect(result).toHaveLength(0);
    });
  });

  describe("should policy", () => {
    const entry = makeEntry({
      source: "house",
      targets: ["kasa", "kaza"],
      policy: "should",
    });

    it("produces no annotation when preferred target is present", () => {
      const result = check.run(
        makeContext("the house is big", "kasa e grandi", [entry])
      );
      expect(result).toHaveLength(0);
    });

    it("produces warning when non-preferred target is used", () => {
      const result = check.run(
        makeContext("the house is big", "kaza e grandi", [entry])
      );
      expect(result.length).toBeGreaterThanOrEqual(1);
      expect(result[0]!.severity).toBe("warning");
    });

    it("points at the actual non-preferred term position", () => {
      const target = "kaza e grandi";
      const result = check.run(
        makeContext("the house is big", target, [entry])
      );
      expect(result.length).toBeGreaterThanOrEqual(1);
      // The annotation should point at "kaza" which starts at position 0
      expect(result[0]!.range.start).toBe(0);
      expect(result[0]!.range.end).toBe(4); // length of "kaza"
    });

    it("produces no annotation when no target is present", () => {
      // should policy only fires when a non-preferred IS present
      const result = check.run(
        makeContext("the house is big", "edifisiu e grandi", [entry])
      );
      expect(result).toHaveLength(0);
    });

    it("produces no annotation when source term is absent", () => {
      const result = check.run(
        makeContext("the car is fast", "karu e rapidu", [entry])
      );
      expect(result).toHaveLength(0);
    });
  });

  describe("avoid policy", () => {
    const entry = makeEntry({
      source: "",
      targets: ["agua", "casa"],
      policy: "avoid",
      notes: "Use Kriolu spelling",
    });

    it("produces error when avoided term is found in target", () => {
      const result = check.run(makeContext("", "N bebe agua", [entry]));
      expect(result).toHaveLength(1);
      expect(result[0]!.severity).toBe("error");
      expect(result[0]!.message).toContain("agua");
      expect(result[0]!.message).toContain("Use Kriolu spelling");
    });

    it("points at the exact position of the avoided term", () => {
      const target = "N bebe agua";
      const result = check.run(makeContext("", target, [entry]));
      expect(result[0]!.range.start).toBe(7); // "agua" starts at index 7
      expect(result[0]!.range.end).toBe(11);
    });

    it("flags multiple avoided terms", () => {
      const result = check.run(makeContext("", "N ten agua na casa", [entry]));
      expect(result).toHaveLength(2);
    });

    it("produces no annotation when avoided terms absent", () => {
      const result = check.run(makeContext("", "N bebe agu na kasa", [entry]));
      expect(result).toHaveLength(0);
    });
  });

  describe("case insensitivity", () => {
    const entry = makeEntry({
      source: "Water",
      targets: ["agu"],
      policy: "must",
    });

    it("matches source term case-insensitively", () => {
      const result = check.run(
        makeContext("water flows", "likidu kori", [entry])
      );
      expect(result).toHaveLength(1);
    });

    it("matches target term case-insensitively", () => {
      const result = check.run(makeContext("Water flows", "Agu kori", [entry]));
      expect(result).toHaveLength(0);
    });
  });

  describe("prefer policy (spec 056)", () => {
    const entry = makeEntry({
      id: "and-conj",
      source: "y",
      targets: ["ku"],
      policy: "prefer",
    });

    it("flags the disfavored Kriolu form in the target text", () => {
      // No source/English text needed — prefer is Kriolu-keyed (mode-agnostic).
      const result = check.run(makeContext("", "pai y mai", [entry]));
      expect(result).toHaveLength(1);
      expect(result[0]?.rule_id).toBe("GLOSSARY_PREFER_and-conj");
      expect(result[0]?.severity).toBe("warning");
      expect(result[0]?.range.side).toBe("target");
    });

    it("carries autofix data (found = matched span, expected = targets[0])", () => {
      const result = check.run(makeContext("", "pai y mai", [entry]));
      expect(result[0]?.data?.found).toBe("y");
      expect(result[0]?.data?.expected).toBe("ku");
      // The disfavored form is at index 4 ("pai " = 4 chars).
      expect(result[0]?.range.start).toBe(4);
      expect(result[0]?.range.end).toBe(5);
    });

    it("uses Unicode word boundaries — does not match inside a larger word", () => {
      const saEntry = makeEntry({
        id: "sa-rule",
        source: "sa",
        targets: ["ta"],
        policy: "prefer",
      });
      // `sa` must NOT match inside `saúdi` (the JS \b bug this avoids).
      const result = check.run(makeContext("", "el sa saúdi", [saEntry]));
      expect(result).toHaveLength(1);
      expect(result[0]?.range.start).toBe(3);
      expect(result[0]?.range.end).toBe(5);
    });

    it("produces no annotation when the disfavored form is absent", () => {
      const result = check.run(makeContext("", "pai ku mai", [entry]));
      expect(result).toHaveLength(0);
    });

    it("flags every occurrence of the disfavored form", () => {
      const result = check.run(makeContext("", "pai y mai y fidju", [entry]));
      expect(result).toHaveLength(2);
    });

    it("flags but offers no fix when no preferred form is available", () => {
      const noTarget = makeEntry({
        id: "no-target",
        source: "y",
        targets: [""],
        policy: "prefer",
      });
      const result = check.run(makeContext("", "pai y mai", [noTarget]));
      expect(result).toHaveLength(1);
      expect(result[0]?.data?.found).toBe("y");
      expect(result[0]?.data?.expected).toBeUndefined();
    });
  });
});
