import { describe, expect, it } from "vitest";
import type { Proposal, ReviewRecord } from "@papia/text-core";

import { proofreadReducer } from "@/hooks/useProofread";
import {
  createInitialProofreadState,
  proofreadSnapshotsEqual,
  serializeForPersistence,
  type ProofreadAction,
  type ProofreadState,
} from "../types";
import type { ProofreadProposal } from "@/lib/prompts";

function proposal(id: string): ProofreadProposal {
  return {
    paragraphId: id,
    before: `${id}-before`,
    after: `${id}-after`,
    rationale: `${id} rationale`,
    categories: ["orthography"],
    ruleIds: [],
  };
}

/** A persisted (review-record) proofread proposal — what `pendingProposals` holds. */
function persisted(id: string): Proposal {
  return {
    paragraphId: id,
    before: `${id}-before`,
    after: `${id}-after`,
    hunks: [],
    rationale: `${id} rationale`,
    categories: ["orthography"],
    ruleIds: [],
    provenance: "proofread",
  };
}

function reduceAll(actions: ProofreadAction[]): ProofreadState {
  return actions.reduce(proofreadReducer, createInitialProofreadState());
}

describe("serializeForPersistence → review record", () => {
  it("returns prevReview unchanged when no run has happened yet", () => {
    expect(
      serializeForPersistence(createInitialProofreadState())
    ).toBeUndefined();
    const prev: ReviewRecord = {
      units: { "x:0": { status: "reviewed" } },
      pendingProposals: [],
    };
    // Un-run proofread must not clobber existing (e.g. bilingual) review state.
    expect(serializeForPersistence(createInitialProofreadState(), prev)).toBe(
      prev
    );
  });

  it("emits lastRunAt + pendingProposals + ignored units", () => {
    const state = reduceAll([
      { type: "RUN_STARTED", mode: "whole-doc" },
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0", "b:10", "c:20"],
        proposals: [proposal("a:0"), proposal("b:10"), proposal("c:20")],
        at: "2026-06-08T12:00:00.000Z",
      },
      { type: "IGNORE_PROPOSAL", id: "b:10" },
    ]);

    const review = serializeForPersistence(state);
    expect(review).toBeDefined();
    expect(review!.lastRunAt).toBe("2026-06-08T12:00:00.000Z");
    expect(review!.pendingProposals.map((p) => p.paragraphId).sort()).toEqual([
      "a:0",
      "b:10",
      "c:20",
    ]);
    expect(
      review!.pendingProposals.every((p) => p.provenance === "proofread")
    ).toBe(true);
    // `b:10` is ignored → unit carries the dismissal flag.
    expect(review!.units["b:10"]).toEqual({ status: "draft", ignored: true });
    expect(review!.units["a:0"]).toBeUndefined();
  });

  it("drops applied proposals (durable in target text)", () => {
    const state = reduceAll([
      { type: "RUN_STARTED", mode: "whole-doc" },
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0", "b:10"],
        proposals: [proposal("a:0"), proposal("b:10")],
        at: "2026-06-08T12:00:00.000Z",
      },
      { type: "ACCEPT_PROPOSAL", id: "a:0" },
    ]);

    const review = serializeForPersistence(state);
    expect(review!.pendingProposals.map((p) => p.paragraphId)).toEqual([
      "b:10",
    ]);
  });

  it("drops outdated proposals (re-derived on next CM6 update)", () => {
    const state = reduceAll([
      { type: "RUN_STARTED", mode: "whole-doc" },
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0", "b:10"],
        proposals: [proposal("a:0"), proposal("b:10")],
        at: "2026-06-08T12:00:00.000Z",
      },
      { type: "MARK_OUTDATED", id: "a:0" },
    ]);

    const review = serializeForPersistence(state);
    expect(review!.pendingProposals.map((p) => p.paragraphId)).toEqual([
      "b:10",
    ]);
  });

  it("preserves durable non-proofread unit statuses (bilingual reviewed)", () => {
    const prev: ReviewRecord = {
      units: { "z:99": { status: "reviewed" } },
      pendingProposals: [],
    };
    const state = reduceAll([
      { type: "RUN_STARTED", mode: "whole-doc" },
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0"],
        proposals: [proposal("a:0")],
        at: "2026-06-08T12:00:00.000Z",
      },
    ]);

    const review = serializeForPersistence(state, prev);
    expect(review!.units["z:99"]).toEqual({ status: "reviewed" });
  });
});

describe("HYDRATE action ← review record", () => {
  it("restores lastRunAt, proposals, and ignored from a review record", () => {
    const review: ReviewRecord = {
      lastRunAt: "2026-06-08T12:00:00.000Z",
      units: { "b:10": { status: "draft", ignored: true } },
      pendingProposals: [persisted("a:0"), persisted("b:10")],
    };

    const state = proofreadReducer(createInitialProofreadState(), {
      type: "HYDRATE",
      review,
    });

    expect(state.lastRunAt).toBe("2026-06-08T12:00:00.000Z");
    expect(Object.keys(state.proposals).sort()).toEqual(["a:0", "b:10"]);
    expect(state.ignored.has("b:10")).toBe(true);
    expect(state.ignored.has("a:0")).toBe(false);
    expect(state.phase).toBe("idle");
    expect(state.applied.size).toBe(0);
    expect(state.outdated.size).toBe(0);
    expect(state.errors).toEqual({});
    expect(state.globalError).toBeNull();
  });

  it("ignores non-proofread (translate-provenance) pending proposals", () => {
    const review: ReviewRecord = {
      lastRunAt: "2026-06-08T12:00:00.000Z",
      units: {},
      pendingProposals: [
        persisted("a:0"),
        { ...persisted("t:5"), provenance: "translate" },
      ],
    };
    const state = proofreadReducer(createInitialProofreadState(), {
      type: "HYDRATE",
      review,
    });
    expect(Object.keys(state.proposals)).toEqual(["a:0"]);
  });

  it("round-trips through serialize → hydrate (pending + ignored preserved)", () => {
    const original = reduceAll([
      { type: "RUN_STARTED", mode: "whole-doc" },
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0", "b:10", "c:20"],
        proposals: [proposal("a:0"), proposal("b:10"), proposal("c:20")],
        at: "2026-06-08T12:00:00.000Z",
      },
      { type: "ACCEPT_PROPOSAL", id: "a:0" },
      { type: "IGNORE_PROPOSAL", id: "b:10" },
    ]);

    const review = serializeForPersistence(original);
    const restored = proofreadReducer(createInitialProofreadState(), {
      type: "HYDRATE",
      review: review!,
    });

    expect(Object.keys(restored.proposals).sort()).toEqual(["b:10", "c:20"]);
    expect(restored.ignored.has("b:10")).toBe(true);
    expect(restored.applied.size).toBe(0);
    expect(restored.lastRunAt).toBe("2026-06-08T12:00:00.000Z");
  });
});

describe("proofreadSnapshotsEqual (review records)", () => {
  const sample: ReviewRecord = {
    lastRunAt: "2026-06-08T12:00:00.000Z",
    units: { "b:10": { status: "draft", ignored: true } },
    pendingProposals: [persisted("a:0"), persisted("b:10")],
  };

  it("treats both-undefined as equal", () => {
    expect(proofreadSnapshotsEqual(undefined, undefined)).toBe(true);
  });

  it("treats one-undefined as not equal", () => {
    expect(proofreadSnapshotsEqual(sample, undefined)).toBe(false);
    expect(proofreadSnapshotsEqual(undefined, sample)).toBe(false);
  });

  it("returns true for structurally-equal records (different refs)", () => {
    const clone = JSON.parse(JSON.stringify(sample)) as ReviewRecord;
    expect(proofreadSnapshotsEqual(sample, clone)).toBe(true);
  });

  it("ignores hunks differences (derived, not authoritative)", () => {
    const clone = JSON.parse(JSON.stringify(sample)) as ReviewRecord;
    clone.pendingProposals[0]!.hunks = [
      { beforeStart: 0, beforeEnd: 1, insText: "x" },
    ];
    expect(proofreadSnapshotsEqual(sample, clone)).toBe(true);
  });

  it("returns false when lastRunAt differs", () => {
    expect(
      proofreadSnapshotsEqual(sample, { ...sample, lastRunAt: "2026-06-09" })
    ).toBe(false);
  });

  it("returns false when proposal text differs", () => {
    const tweaked: ReviewRecord = {
      ...sample,
      pendingProposals: [
        { ...sample.pendingProposals[0]!, after: "changed" },
        sample.pendingProposals[1]!,
      ],
    };
    expect(proofreadSnapshotsEqual(sample, tweaked)).toBe(false);
  });

  it("returns false when ignored units differ", () => {
    const tweaked: ReviewRecord = {
      ...sample,
      units: { "a:0": { status: "draft", ignored: true } },
    };
    expect(proofreadSnapshotsEqual(sample, tweaked)).toBe(false);
  });
});
