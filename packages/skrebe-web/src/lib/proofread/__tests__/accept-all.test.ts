import { describe, expect, it, vi } from "vitest";

import { formatAcceptAllToast, runAcceptAll } from "../accept-all";
import { StaleProposalError } from "@/lib/editor/proofread-apply";
import type { ProofreadProposal } from "@/lib/proofread/types";

function proposal(id: string, after = `${id}-after`): ProofreadProposal {
  return {
    paragraphId: id,
    before: `${id}-before`,
    after,
    rationale: `${id} rationale`,
    categories: ["orthography"],
    ruleIds: [],
  };
}

describe("runAcceptAll", () => {
  it("accepts each pending proposal in reverse document order and counts successes (T-24)", async () => {
    const acceptCard = vi.fn();
    const markOutdated = vi.fn();
    const applyOne = vi.fn(async (_proposal: ProofreadProposal) => undefined);

    const result = await runAcceptAll({
      proposals: [proposal("a:0"), proposal("b:10"), proposal("c:20")],
      outdated: new Set(),
      applyOne,
      acceptCard,
      markOutdated,
    });

    expect(result).toEqual({
      accepted: 3,
      skippedOutdated: 0,
      skippedDuringRun: 0,
      failed: 0,
    });
    // Reverse-order iteration: latest offset first so earlier paragraphs'
    // stored startOffsets stay valid across the loop.
    expect(applyOne.mock.calls.map((c) => c[0].paragraphId)).toEqual([
      "c:20",
      "b:10",
      "a:0",
    ]);
    expect(acceptCard.mock.calls.map((c) => c[0])).toEqual([
      "c:20",
      "b:10",
      "a:0",
    ]);
    expect(markOutdated).not.toHaveBeenCalled();
  });

  it("reverse-order is robust even when the caller passes proposals out of document order", async () => {
    const acceptCard = vi.fn();
    const applyOne = vi.fn(async (_proposal: ProofreadProposal) => undefined);

    // Caller hands them mis-shuffled — runAcceptAll still sorts internally.
    await runAcceptAll({
      proposals: [proposal("b:10"), proposal("a:0"), proposal("c:20")],
      outdated: new Set(),
      applyOne,
      acceptCard,
      markOutdated: vi.fn(),
    });

    expect(applyOne.mock.calls.map((c) => c[0].paragraphId)).toEqual([
      "c:20",
      "b:10",
      "a:0",
    ]);
  });

  it("skips pre-outdated cards without calling applyOne", async () => {
    const acceptCard = vi.fn();
    const markOutdated = vi.fn();
    const applyOne = vi.fn(async () => undefined);

    const result = await runAcceptAll({
      proposals: [proposal("a:0"), proposal("b:10")],
      outdated: new Set(["a:0"]),
      applyOne,
      acceptCard,
      markOutdated,
    });

    expect(result.skippedOutdated).toBe(1);
    expect(result.accepted).toBe(1);
    expect(applyOne).toHaveBeenCalledTimes(1);
    const firstCall = applyOne.mock.calls[0] as [ProofreadProposal] | undefined;
    expect(firstCall?.[0].paragraphId).toBe("b:10");
    expect(acceptCard).toHaveBeenCalledWith("b:10");
    // Pre-outdated card is left alone — markOutdated is NOT re-fired.
    expect(markOutdated).not.toHaveBeenCalled();
  });

  it("flips a card to outdated when applyOne throws StaleProposalError and continues iterating", async () => {
    const acceptCard = vi.fn();
    const markOutdated = vi.fn();
    const applyOne = vi.fn(async (p: ProofreadProposal) => {
      if (p.paragraphId === "b:10") {
        throw new StaleProposalError("b:10", "before-mismatch");
      }
    });

    const result = await runAcceptAll({
      proposals: [proposal("a:0"), proposal("b:10"), proposal("c:20")],
      outdated: new Set(),
      applyOne,
      acceptCard,
      markOutdated,
    });

    expect(result).toEqual({
      accepted: 2,
      skippedOutdated: 0,
      skippedDuringRun: 1,
      failed: 0,
    });
    // Reverse-order: c:20 applied first, then b:10 throws, then a:0 applied.
    expect(acceptCard.mock.calls.map((c) => c[0])).toEqual(["c:20", "a:0"]);
    expect(markOutdated).toHaveBeenCalledWith("b:10");
  });

  it("counts non-stale exceptions under `failed` and still marks outdated to stop re-clicks", async () => {
    const acceptCard = vi.fn();
    const markOutdated = vi.fn();
    const applyOne = vi.fn(async () => {
      throw new Error("unexpected CM6 boom");
    });

    const result = await runAcceptAll({
      proposals: [proposal("a:0"), proposal("b:10")],
      outdated: new Set(),
      applyOne,
      acceptCard,
      markOutdated,
    });

    expect(result).toEqual({
      accepted: 0,
      skippedOutdated: 0,
      skippedDuringRun: 0,
      failed: 2,
    });
    expect(markOutdated).toHaveBeenCalledTimes(2);
    expect(acceptCard).not.toHaveBeenCalled();
  });
});

describe("formatAcceptAllToast", () => {
  it("returns null when nothing happened", () => {
    expect(
      formatAcceptAllToast({
        accepted: 0,
        skippedOutdated: 0,
        skippedDuringRun: 0,
        failed: 0,
      })
    ).toBeNull();
  });

  it("returns a success toast when no skips", () => {
    expect(
      formatAcceptAllToast({
        accepted: 3,
        skippedOutdated: 0,
        skippedDuringRun: 0,
        failed: 0,
      })
    ).toEqual({ kind: "success", message: "Accepted 3 proposals." });
  });

  it("singularizes the success message for 1 acceptance", () => {
    expect(
      formatAcceptAllToast({
        accepted: 1,
        skippedOutdated: 0,
        skippedDuringRun: 0,
        failed: 0,
      })
    ).toEqual({ kind: "success", message: "Accepted 1 proposal." });
  });

  it("returns a warning when any skipped (pre-existing + during-run + failed combined)", () => {
    expect(
      formatAcceptAllToast({
        accepted: 2,
        skippedOutdated: 1,
        skippedDuringRun: 1,
        failed: 0,
      })
    ).toEqual({
      kind: "warning",
      message: "Skipped 2 outdated cards — re-run to refresh.",
    });
  });

  it("singularizes the warning when only one was skipped", () => {
    expect(
      formatAcceptAllToast({
        accepted: 0,
        skippedOutdated: 1,
        skippedDuringRun: 0,
        failed: 0,
      })
    ).toEqual({
      kind: "warning",
      message: "Skipped 1 outdated card — re-run to refresh.",
    });
  });
});
