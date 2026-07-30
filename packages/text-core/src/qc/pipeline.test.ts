/**
 * CheckPipeline Tests
 *
 * Tests for the pipeline orchestrator including overlap resolution,
 * aggregation, and sorting.
 */

import { describe, it, expect } from "vitest";
import { CheckPipeline } from "./pipeline.js";
import type { Check, CheckContext } from "./types.js";
import type { Annotation } from "../annotations.js";

/** Stub check that returns provided annotations */
function stubCheck(id: string, annotations: Annotation[]): Check {
  return {
    id,
    name: `Stub: ${id}`,
    run: () => annotations,
  };
}

function makeAnnotation(overrides: Partial<Annotation>): Annotation {
  return {
    id: overrides.id ?? "ann-1",
    type: "alupec",
    severity: "warning",
    range: { side: "target", start: 0, end: 5 },
    message: "test",
    rule_id: "TEST",
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("CheckPipeline", () => {
  describe("registration", () => {
    it("starts with no checks", () => {
      const pipeline = new CheckPipeline();
      expect(pipeline.getChecks()).toHaveLength(0);
    });

    it("registers a single check", () => {
      const pipeline = new CheckPipeline();
      pipeline.register(stubCheck("a", []));
      expect(pipeline.getChecks()).toHaveLength(1);
    });

    it("registers multiple checks", () => {
      const pipeline = new CheckPipeline();
      pipeline.registerAll([stubCheck("a", []), stubCheck("b", [])]);
      expect(pipeline.getChecks()).toHaveLength(2);
    });

    it("clears all checks", () => {
      const pipeline = new CheckPipeline();
      pipeline.registerAll([stubCheck("a", []), stubCheck("b", [])]);
      pipeline.clear();
      expect(pipeline.getChecks()).toHaveLength(0);
    });
  });

  describe("aggregation", () => {
    it("aggregates annotations from multiple checks", () => {
      const pipeline = new CheckPipeline();
      pipeline.register(
        stubCheck("a", [
          makeAnnotation({
            id: "a1",
            range: { side: "target", start: 0, end: 3 },
          }),
        ])
      );
      pipeline.register(
        stubCheck("b", [
          makeAnnotation({
            id: "b1",
            range: { side: "target", start: 10, end: 15 },
          }),
        ])
      );

      const ctx: CheckContext = { source: "", target: "hello world test" };
      const result = pipeline.run(ctx);

      expect(result.total).toBe(2);
      expect(result.annotations).toHaveLength(2);
    });

    it("counts severities correctly", () => {
      const pipeline = new CheckPipeline();
      pipeline.register(
        stubCheck("mixed", [
          makeAnnotation({
            id: "e1",
            severity: "error",
            range: { side: "target", start: 0, end: 3 },
          }),
          makeAnnotation({
            id: "w1",
            severity: "warning",
            range: { side: "target", start: 5, end: 8 },
          }),
          makeAnnotation({
            id: "w2",
            severity: "warning",
            range: { side: "target", start: 10, end: 13 },
          }),
          makeAnnotation({
            id: "i1",
            severity: "info",
            range: { side: "target", start: 15, end: 18 },
          }),
        ])
      );

      const result = pipeline.run({ source: "", target: "" });
      expect(result.errors).toBe(1);
      expect(result.warnings).toBe(2);
      expect(result.info).toBe(1);
      expect(result.total).toBe(4);
    });
  });

  describe("sorting", () => {
    it("sorts annotations by start position", () => {
      const pipeline = new CheckPipeline();
      pipeline.register(
        stubCheck("unsorted", [
          makeAnnotation({
            id: "c",
            range: { side: "target", start: 20, end: 25 },
          }),
          makeAnnotation({
            id: "a",
            range: { side: "target", start: 0, end: 5 },
          }),
          makeAnnotation({
            id: "b",
            range: { side: "target", start: 10, end: 15 },
          }),
        ])
      );

      const result = pipeline.run({ source: "", target: "" });
      expect(result.annotations.map((a) => a.id)).toEqual(["a", "b", "c"]);
    });

    it("breaks ties by end position", () => {
      const pipeline = new CheckPipeline();
      pipeline.register(
        stubCheck("ties", [
          makeAnnotation({
            id: "long",
            severity: "info",
            range: { side: "target", start: 0, end: 10 },
          }),
          makeAnnotation({
            id: "short",
            severity: "error",
            range: { side: "target", start: 0, end: 5 },
          }),
        ])
      );

      const result = pipeline.run({ source: "", target: "" });
      // Higher severity (error) wins overlap, so only "short" survives
      expect(result.annotations).toHaveLength(1);
      expect(result.annotations[0]!.id).toBe("short");
    });
  });

  describe("overlap resolution", () => {
    it("keeps higher severity when annotations overlap", () => {
      const pipeline = new CheckPipeline();
      pipeline.register(
        stubCheck("overlapping", [
          makeAnnotation({
            id: "low",
            severity: "info",
            range: { side: "target", start: 0, end: 10 },
          }),
          makeAnnotation({
            id: "high",
            severity: "error",
            range: { side: "target", start: 5, end: 15 },
          }),
        ])
      );

      const result = pipeline.run({ source: "", target: "" });
      expect(result.annotations).toHaveLength(1);
      expect(result.annotations[0]!.id).toBe("high");
    });

    it("keeps first when equal severity overlaps", () => {
      const pipeline = new CheckPipeline();
      pipeline.register(
        stubCheck("equal", [
          makeAnnotation({
            id: "first",
            severity: "warning",
            range: { side: "target", start: 0, end: 10 },
          }),
          makeAnnotation({
            id: "second",
            severity: "warning",
            range: { side: "target", start: 5, end: 15 },
          }),
        ])
      );

      const result = pipeline.run({ source: "", target: "" });
      expect(result.annotations).toHaveLength(1);
      expect(result.annotations[0]!.id).toBe("first");
    });

    it("does not resolve overlaps across different sides", () => {
      const pipeline = new CheckPipeline();
      pipeline.register(
        stubCheck("different-sides", [
          makeAnnotation({
            id: "source",
            severity: "info",
            range: { side: "source", start: 0, end: 10 },
          }),
          makeAnnotation({
            id: "target",
            severity: "error",
            range: { side: "target", start: 0, end: 10 },
          }),
        ])
      );

      const result = pipeline.run({ source: "", target: "" });
      expect(result.annotations).toHaveLength(2);
    });

    it("keeps non-overlapping annotations intact", () => {
      const pipeline = new CheckPipeline();
      pipeline.register(
        stubCheck("no-overlap", [
          makeAnnotation({
            id: "a",
            range: { side: "target", start: 0, end: 5 },
          }),
          makeAnnotation({
            id: "b",
            range: { side: "target", start: 10, end: 15 },
          }),
          makeAnnotation({
            id: "c",
            range: { side: "target", start: 20, end: 25 },
          }),
        ])
      );

      const result = pipeline.run({ source: "", target: "" });
      expect(result.annotations).toHaveLength(3);
    });
  });

  describe("empty state", () => {
    it("returns zero counts with no checks", () => {
      const pipeline = new CheckPipeline();
      const result = pipeline.run({ source: "", target: "" });
      expect(result.total).toBe(0);
      expect(result.errors).toBe(0);
      expect(result.warnings).toBe(0);
      expect(result.info).toBe(0);
      expect(result.annotations).toHaveLength(0);
    });

    it("returns zero counts when checks produce no annotations", () => {
      const pipeline = new CheckPipeline();
      pipeline.register(stubCheck("empty", []));
      const result = pipeline.run({ source: "", target: "" });
      expect(result.total).toBe(0);
    });
  });
});
