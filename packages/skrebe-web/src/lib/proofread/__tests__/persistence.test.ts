import { describe, expect, it } from "vitest";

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

function reduceAll(actions: ProofreadAction[]): ProofreadState {
  return actions.reduce(proofreadReducer, createInitialProofreadState());
}

describe("serializeForPersistence", () => {
  it("returns undefined when no run has happened yet", () => {
    expect(
      serializeForPersistence(createInitialProofreadState())
    ).toBeUndefined();
  });

  it("emits lastRunAt + pending proposals + ignored ids", () => {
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

    const snap = serializeForPersistence(state);
    expect(snap).toBeDefined();
    expect(snap!.lastRunAt).toBe("2026-06-08T12:00:00.000Z");
    // `applied` proposals are filtered out (durable in target text); `b:10`
    // is `ignored` and stays in `proposals` for restore, plus in `ignored`.
    expect(snap!.proposals.map((p) => p.paragraphId).sort()).toEqual([
      "a:0",
      "b:10",
      "c:20",
    ]);
    expect(snap!.ignored).toEqual(["b:10"]);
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

    const snap = serializeForPersistence(state);
    expect(snap!.proposals.map((p) => p.paragraphId)).toEqual(["b:10"]);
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

    const snap = serializeForPersistence(state);
    expect(snap!.proposals.map((p) => p.paragraphId)).toEqual(["b:10"]);
  });
});

describe("HYDRATE action", () => {
  it("restores lastRunAt, proposals, and ignored from a snapshot", () => {
    const snapshot = {
      lastRunAt: "2026-06-08T12:00:00.000Z",
      proposals: [proposal("a:0"), proposal("b:10")],
      ignored: ["b:10"],
    };

    const state = proofreadReducer(createInitialProofreadState(), {
      type: "HYDRATE",
      snapshot,
    });

    expect(state.lastRunAt).toBe("2026-06-08T12:00:00.000Z");
    expect(Object.keys(state.proposals).sort()).toEqual(["a:0", "b:10"]);
    expect(state.ignored.has("b:10")).toBe(true);
    expect(state.ignored.has("a:0")).toBe(false);
    // Runtime fields default-initialized.
    expect(state.phase).toBe("idle");
    expect(state.applied.size).toBe(0);
    expect(state.outdated.size).toBe(0);
    expect(state.errors).toEqual({});
    expect(state.globalError).toBeNull();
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

    const snap = serializeForPersistence(original);
    const restored = proofreadReducer(createInitialProofreadState(), {
      type: "HYDRATE",
      snapshot: snap!,
    });

    // Applied paragraph is gone (its text edit is durable in target.text);
    // ignored + still-pending proposals survive.
    expect(Object.keys(restored.proposals).sort()).toEqual(["b:10", "c:20"]);
    expect(restored.ignored.has("b:10")).toBe(true);
    expect(restored.applied.size).toBe(0);
    expect(restored.lastRunAt).toBe("2026-06-08T12:00:00.000Z");
  });
});

describe("proofreadSnapshotsEqual", () => {
  const sample = {
    lastRunAt: "2026-06-08T12:00:00.000Z",
    proposals: [proposal("a:0"), proposal("b:10")],
    ignored: ["b:10"],
  };

  it("treats both-undefined as equal", () => {
    expect(proofreadSnapshotsEqual(undefined, undefined)).toBe(true);
  });

  it("treats one-undefined as not equal", () => {
    expect(proofreadSnapshotsEqual(sample, undefined)).toBe(false);
    expect(proofreadSnapshotsEqual(undefined, sample)).toBe(false);
  });

  it("returns true for structurally-equal snapshots (different refs)", () => {
    const clone = JSON.parse(JSON.stringify(sample));
    expect(proofreadSnapshotsEqual(sample, clone)).toBe(true);
  });

  it("returns false when lastRunAt differs", () => {
    expect(
      proofreadSnapshotsEqual(sample, { ...sample, lastRunAt: "2026-06-09" })
    ).toBe(false);
  });

  it("returns false when proposal text differs", () => {
    const tweaked = {
      ...sample,
      proposals: [
        { ...sample.proposals[0]!, after: "changed" },
        sample.proposals[1]!,
      ],
    };
    expect(proofreadSnapshotsEqual(sample, tweaked)).toBe(false);
  });

  it("returns false when ignored ids differ", () => {
    expect(
      proofreadSnapshotsEqual(sample, { ...sample, ignored: ["a:0"] })
    ).toBe(false);
  });
});
