// @vitest-environment node
import { describe, it, expect } from "vitest";
import { proofreadReducer } from "./useProofread";
import {
  createInitialProofreadState,
  getProposalStatus,
  type ProofreadProposal,
} from "../proofread/types";

function proposal(
  id: string,
  over: Partial<ProofreadProposal> = {}
): ProofreadProposal {
  return {
    paragraphId: id,
    before: "antes",
    after: "dipôs",
    rationale: "fix",
    categories: ["orthography"],
    ruleIds: [],
    ...over,
  };
}

describe("proofreadReducer (ported, T-15)", () => {
  it("RUN_SUCCEEDED caches only requested IDs, leaving siblings intact", () => {
    let state = createInitialProofreadState();
    state = proofreadReducer(state, {
      type: "RUN_SUCCEEDED",
      requestedIds: ["p:0", "p:10"],
      proposals: [proposal("p:0"), proposal("p:10")],
      at: "t0",
    });
    // Re-run only p:0 with a fresh proposal; p:10 must survive untouched.
    state = proofreadReducer(state, {
      type: "RUN_SUCCEEDED",
      requestedIds: ["p:0"],
      proposals: [proposal("p:0", { after: "novu" })],
      at: "t1",
    });
    expect(state.proposals["p:0"]!.after).toBe("novu");
    expect(state.proposals["p:10"]).toBeDefined();
    expect(state.phase).toBe("review");
  });

  it("ACCEPT then IGNORE flips set membership and getProposalStatus", () => {
    let state = createInitialProofreadState();
    state = proofreadReducer(state, {
      type: "RUN_SUCCEEDED",
      requestedIds: ["p:0"],
      proposals: [proposal("p:0")],
      at: "t0",
    });
    expect(getProposalStatus(state, "p:0")).toBe("pending");

    state = proofreadReducer(state, { type: "ACCEPT_PROPOSAL", id: "p:0" });
    expect(getProposalStatus(state, "p:0")).toBe("applied");

    state = proofreadReducer(state, { type: "IGNORE_PROPOSAL", id: "p:0" });
    expect(getProposalStatus(state, "p:0")).toBe("ignored");
  });

  it("MARK_OUTDATED rolls back a prior accept", () => {
    let state = createInitialProofreadState();
    state = proofreadReducer(state, {
      type: "RUN_SUCCEEDED",
      requestedIds: ["p:0"],
      proposals: [proposal("p:0")],
      at: "t0",
    });
    state = proofreadReducer(state, { type: "ACCEPT_PROPOSAL", id: "p:0" });
    state = proofreadReducer(state, { type: "MARK_OUTDATED", id: "p:0" });
    expect(getProposalStatus(state, "p:0")).toBe("outdated");
    expect(state.applied.has("p:0")).toBe(false);
  });
});
