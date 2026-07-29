/**
 * PreservationCheck Tests
 *
 * Tests for verifying that content preserved from source
 * appears in the target translation.
 */

import { describe, it, expect } from "vitest";
import { PreservationCheck } from "./preservation.js";
import type { CheckContext } from "./types.js";

function makeContext(source: string, target: string): CheckContext {
  return { source, target };
}

describe("PreservationCheck", () => {
  const check = new PreservationCheck();

  describe("numbers", () => {
    it("produces no annotation when number is preserved", () => {
      const result = check.run(makeContext("I have 42 items", "N ten 42 kusa"));
      expect(result).toHaveLength(0);
    });

    it("flags missing number", () => {
      const result = check.run(makeContext("I have 42 items", "N ten kuza"));
      const numAnnotation = result.find(
        (a) => a.rule_id === "PRESERVATION_NUMBER"
      );
      expect(numAnnotation).toBeDefined();
      expect(numAnnotation?.message).toContain("42");
    });

    it("handles decimal numbers", () => {
      const result = check.run(makeContext("Price is 9.99", "Presu e"));
      expect(result.find((a) => a.message.includes("9.99"))).toBeDefined();
    });

    it("handles comma-separated numbers", () => {
      const result = check.run(makeContext("Total: 1,000", "Total: 1,000"));
      expect(result).toHaveLength(0);
    });
  });

  describe("URLs", () => {
    it("preserves URL", () => {
      const url = "https://example.com/page";
      const result = check.run(makeContext(`Visit ${url}`, `Vizita ${url}`));
      expect(
        result.filter((a) => a.rule_id === "PRESERVATION_URL")
      ).toHaveLength(0);
    });

    it("flags missing URL", () => {
      const result = check.run(
        makeContext("Visit https://example.com", "Vizita website")
      );
      expect(
        result.find((a) => a.rule_id === "PRESERVATION_URL")
      ).toBeDefined();
    });
  });

  describe("emails", () => {
    it("preserves email", () => {
      const result = check.run(
        makeContext("Email: test@example.com", "Email: test@example.com")
      );
      expect(
        result.filter((a) => a.rule_id === "PRESERVATION_EMAIL")
      ).toHaveLength(0);
    });

    it("flags missing email", () => {
      const result = check.run(
        makeContext("Contact test@example.com", "Kontakta nos")
      );
      expect(
        result.find((a) => a.rule_id === "PRESERVATION_EMAIL")
      ).toBeDefined();
    });
  });

  describe("handles", () => {
    it("preserves social handle", () => {
      const result = check.run(makeContext("Follow @kriolu", "Sigui @kriolu"));
      expect(
        result.filter((a) => a.rule_id === "PRESERVATION_HANDLE")
      ).toHaveLength(0);
    });

    it("flags missing handle", () => {
      const result = check.run(makeContext("Follow @kriolu", "Sigui nos"));
      expect(
        result.find((a) => a.rule_id === "PRESERVATION_HANDLE")
      ).toBeDefined();
    });
  });

  describe("dates", () => {
    it("preserves ISO date", () => {
      const result = check.run(
        makeContext("Date: 2024-01-15", "Data: 2024-01-15")
      );
      expect(
        result.filter((a) => a.rule_id === "PRESERVATION_DATE")
      ).toHaveLength(0);
    });

    it("flags missing date", () => {
      const result = check.run(makeContext("Due: 2024-01-15", "Data: amanhan"));
      expect(
        result.find((a) => a.rule_id === "PRESERVATION_DATE")
      ).toBeDefined();
    });

    it("preserves named dates", () => {
      const result = check.run(
        makeContext("Due: January 15, 2024", "Data: January 15, 2024")
      );
      expect(
        result.filter((a) => a.rule_id === "PRESERVATION_DATE")
      ).toHaveLength(0);
    });
  });

  describe("reference IDs", () => {
    it("preserves reference ID", () => {
      const result = check.run(
        makeContext("Ticket ABC-123", "Bilhete ABC-123")
      );
      expect(
        result.filter((a) => a.rule_id === "PRESERVATION_ID")
      ).toHaveLength(0);
    });

    it("flags missing reference ID", () => {
      const result = check.run(makeContext("See issue #456", "Odja asuntu"));
      expect(result.find((a) => a.rule_id === "PRESERVATION_ID")).toBeDefined();
    });
  });

  describe("document-level sentinel", () => {
    it("uses position (0,0) for missing items", () => {
      const result = check.run(
        makeContext("Visit https://example.com", "Vizita website")
      );
      const ann = result[0];
      expect(ann!.range.start).toBe(0);
      expect(ann!.range.end).toBe(0);
    });

    it("sets side to target", () => {
      const result = check.run(makeContext("Number 42", "Numeru"));
      expect(result[0]!.range.side).toBe("target");
    });
  });

  describe("multiple items", () => {
    it("flags each missing item separately", () => {
      const result = check.run(
        makeContext(
          "Call 555-1234 or email test@example.com",
          "Txama nos o manda email"
        )
      );
      // Should have annotations for the missing number and email
      expect(result.length).toBeGreaterThanOrEqual(2);
    });

    it("no annotations when all items preserved", () => {
      const source = "Visit https://example.com on 2024-01-15 ref #42";
      const target = "Vizita https://example.com na 2024-01-15 ref #42";
      const result = check.run(makeContext(source, target));
      expect(result).toHaveLength(0);
    });
  });
});
