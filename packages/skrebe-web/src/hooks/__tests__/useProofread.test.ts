// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

import { proofreadReducer, useProofread } from "../useProofread";
import {
  ProofreadCapError,
  ProofreadModelError,
  ProofreadRateLimitError,
  type ProofreadServiceLike,
} from "@/services/proofreadService";
import {
  createInitialProofreadState,
  type ProofreadAction,
  type ProofreadState,
} from "@/lib/proofread/types";
import type { ProofreadProposal } from "@/lib/prompts";

/**
 * The reducer is pure and the hook just wires it to async drivers — the
 * suite leans on the reducer for transition coverage and reserves
 * `renderHook` for service-driven branches (cap / rate-limit / model
 * errors + the per-paragraph isolation invariant).
 */

function proposal(
  id: string,
  after = `${id}-after`,
  category: ProofreadProposal["categories"][number] = "orthography"
): ProofreadProposal {
  return {
    paragraphId: id,
    before: `${id}-before`,
    after,
    rationale: `${id} rationale`,
    categories: [category],
    ruleIds: [],
  };
}

function paragraphRequest(id: string, offset = 0) {
  return {
    id,
    hash: "deadbeef",
    text: `${id}-text`,
    startOffset: offset,
  };
}

function reduceAll(actions: ProofreadAction[]): ProofreadState {
  return actions.reduce(proofreadReducer, createInitialProofreadState());
}

describe("proofreadReducer", () => {
  it("starts at idle with no proposals", () => {
    const state = createInitialProofreadState();
    expect(state.phase).toBe("idle");
    expect(Object.keys(state.proposals)).toHaveLength(0);
    expect(state.applied.size).toBe(0);
    expect(state.ignored.size).toBe(0);
    expect(state.outdated.size).toBe(0);
    expect(state.activeId).toBeNull();
    expect(state.globalError).toBeNull();
  });

  it("RUN_STARTED → fetching, clears prior globalError", () => {
    const state = reduceAll([
      {
        type: "RUN_FAILED",
        scope: "global",
        error: { kind: "network", message: "boom" },
      },
      { type: "RUN_STARTED", mode: "whole-doc" },
    ]);
    expect(state.phase).toBe("fetching");
    expect(state.globalError).toBeNull();
  });

  it("RUN_SUCCEEDED → review, populates proposals, stamps lastRunAt", () => {
    const state = reduceAll([
      { type: "RUN_STARTED", mode: "whole-doc" },
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0", "b:10"],
        proposals: [proposal("a:0"), proposal("b:10")],
        at: "2026-06-01T12:00:00.000Z",
      },
    ]);
    expect(state.phase).toBe("review");
    expect(Object.keys(state.proposals)).toEqual(["a:0", "b:10"]);
    expect(state.lastRunAt).toBe("2026-06-01T12:00:00.000Z");
  });

  it("RUN_FAILED (global) with no proposals → idle + globalError", () => {
    const state = reduceAll([
      { type: "RUN_STARTED", mode: "whole-doc" },
      {
        type: "RUN_FAILED",
        scope: "global",
        error: { kind: "network", message: "fetch failed" },
      },
    ]);
    expect(state.phase).toBe("idle");
    expect(state.globalError).toEqual({
      kind: "network",
      message: "fetch failed",
    });
  });

  it("RUN_FAILED (global) with existing proposals stays in review", () => {
    const state = reduceAll([
      { type: "RUN_STARTED", mode: "whole-doc" },
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0"],
        proposals: [proposal("a:0")],
        at: "2026-06-01T12:00:00.000Z",
      },
      { type: "RUN_STARTED", mode: "whole-doc" },
      {
        type: "RUN_FAILED",
        scope: "global",
        error: { kind: "network", message: "retry boom" },
      },
    ]);
    expect(state.phase).toBe("review");
    expect(state.proposals["a:0"]).toBeDefined();
    expect(state.globalError?.kind).toBe("network");
  });

  it("ACCEPT_PROPOSAL moves pending → applied", () => {
    const state = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0"],
        proposals: [proposal("a:0")],
        at: "now",
      },
      { type: "ACCEPT_PROPOSAL", id: "a:0" },
    ]);
    expect(state.applied.has("a:0")).toBe(true);
    expect(state.ignored.has("a:0")).toBe(false);
  });

  it("IGNORE_PROPOSAL moves pending → ignored and clears prior applied", () => {
    const state = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0"],
        proposals: [proposal("a:0")],
        at: "now",
      },
      { type: "ACCEPT_PROPOSAL", id: "a:0" },
      { type: "IGNORE_PROPOSAL", id: "a:0" },
    ]);
    expect(state.ignored.has("a:0")).toBe(true);
    expect(state.applied.has("a:0")).toBe(false);
  });

  it("ACCEPT_HUNK on multi-hunk: mutates before to post-accept slice, keeps after (PR #123 fix #4)", () => {
    const multiHunkProposal: ProofreadProposal = {
      paragraphId: "m:0",
      before: "foo aaa bar bbb baz",
      after: "foo ccc bar ddd baz",
      rationale: "two hunks",
      categories: ["orthography"],
      ruleIds: [],
    };
    const state = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["m:0"],
        proposals: [multiHunkProposal],
        at: "now",
      },
      { type: "ACCEPT_HUNK", id: "m:0", hunkIndex: 0 },
    ]);
    const updated = state.proposals["m:0"]!;
    // hunk 0 (aaa→ccc) applied; before now starts with the post-accept text.
    expect(updated.before).toBe("foo ccc bar bbb baz");
    // after still represents the LLM's full revision so "Accept all" still works.
    expect(updated.after).toBe("foo ccc bar ddd baz");
    // Not yet applied — surviving hunk[1] (bbb→ddd) remains.
    expect(state.applied.has("m:0")).toBe(false);
    expect(state.activeOverlayParagraphId).toBeNull();
  });

  it("ACCEPT_HUNK on last surviving hunk flips to applied + clears overlay anchor", () => {
    const single: ProofreadProposal = {
      paragraphId: "s:0",
      before: "hello world",
      after: "hello, world",
      rationale: "single hunk",
      categories: ["orthography"],
      ruleIds: [],
    };
    const state = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["s:0"],
        proposals: [single],
        at: "now",
      },
      { type: "SET_OVERLAY", id: "s:0" },
      { type: "ACCEPT_HUNK", id: "s:0", hunkIndex: 0 },
    ]);
    expect(state.applied.has("s:0")).toBe(true);
    expect(state.activeOverlayParagraphId).toBeNull();
  });

  it("ACCEPT_HUNK is idempotent on terminal states (no-op return = same reference)", () => {
    const single: ProofreadProposal = {
      paragraphId: "s:0",
      before: "hello world",
      after: "hello, world",
      rationale: "single hunk",
      categories: ["orthography"],
      ruleIds: [],
    };
    const after = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["s:0"],
        proposals: [single],
        at: "now",
      },
      { type: "ACCEPT_PROPOSAL", id: "s:0" },
    ]);
    // Same dispatch on an already-applied paragraph should return the
    // same reference (the reducer's no-op contract).
    const next = proofreadReducer(after, {
      type: "ACCEPT_HUNK",
      id: "s:0",
      hunkIndex: 0,
    });
    expect(next).toBe(after);
  });

  it("REJECT_HUNK on multi-hunk: recomputes `after` so the rejected span disappears from the diff", () => {
    const multi: ProofreadProposal = {
      paragraphId: "m:0",
      before: "foo aaa bar bbb baz",
      after: "foo ccc bar ddd baz",
      rationale: "two hunks",
      categories: ["orthography"],
      ruleIds: [],
    };
    const state = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["m:0"],
        proposals: [multi],
        at: "now",
      },
      { type: "REJECT_HUNK", id: "m:0", hunkIndex: 0 },
    ]);
    const updated = state.proposals["m:0"]!;
    // hunk 0 (aaa→ccc) rejected: the new `after` keeps `aaa` and applies
    // only hunk 1 (bbb→ddd) to `before`.
    expect(updated.before).toBe("foo aaa bar bbb baz");
    expect(updated.after).toBe("foo aaa bar ddd baz");
    expect(state.ignored.has("m:0")).toBe(false);
  });

  it("REJECT_HUNK on last surviving hunk flips to ignored + clears overlay anchor", () => {
    const single: ProofreadProposal = {
      paragraphId: "s:0",
      before: "hello world",
      after: "hello, world",
      rationale: "single hunk",
      categories: ["orthography"],
      ruleIds: [],
    };
    const state = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["s:0"],
        proposals: [single],
        at: "now",
      },
      { type: "SET_OVERLAY", id: "s:0" },
      { type: "REJECT_HUNK", id: "s:0", hunkIndex: 0 },
    ]);
    expect(state.ignored.has("s:0")).toBe(true);
    expect(state.activeOverlayParagraphId).toBeNull();
  });

  it("EDIT_AND_ACCEPT updates `after` and marks applied", () => {
    const state = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0"],
        proposals: [proposal("a:0", "first")],
        at: "now",
      },
      { type: "EDIT_AND_ACCEPT", id: "a:0", after: "user-edit" },
    ]);
    expect(state.proposals["a:0"]?.after).toBe("user-edit");
    expect(state.applied.has("a:0")).toBe(true);
  });

  it("MARK_OUTDATED flips a single card without touching siblings", () => {
    const state = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0", "b:10"],
        proposals: [proposal("a:0"), proposal("b:10")],
        at: "now",
      },
      { type: "MARK_OUTDATED", id: "b:10" },
    ]);
    expect(state.outdated.has("b:10")).toBe(true);
    expect(state.outdated.has("a:0")).toBe(false);
    expect(state.proposals["a:0"]).toBeDefined();
    expect(state.proposals["b:10"]).toBeDefined();
  });

  it("MARK_OUTDATED rolls back a prior accept (stale catch path)", () => {
    const state = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0"],
        proposals: [proposal("a:0")],
        at: "now",
      },
      { type: "ACCEPT_PROPOSAL", id: "a:0" },
      { type: "MARK_OUTDATED", id: "a:0" },
    ]);
    expect(state.applied.has("a:0")).toBe(false);
    expect(state.outdated.has("a:0")).toBe(true);
  });

  it("CLEAR_ALL resets to the initial state", () => {
    const state = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0"],
        proposals: [proposal("a:0")],
        at: "now",
      },
      { type: "CLEAR_ALL" },
    ]);
    expect(state.phase).toBe("idle");
    expect(Object.keys(state.proposals)).toHaveLength(0);
    expect(state.lastRunAt).toBeNull();
  });

  it("APPLYING_STARTED only fires from review", () => {
    const stale = proofreadReducer(createInitialProofreadState(), {
      type: "APPLYING_STARTED",
    });
    expect(stale.phase).toBe("idle");

    const live = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0"],
        proposals: [proposal("a:0")],
        at: "now",
      },
      { type: "APPLYING_STARTED" },
    ]);
    expect(live.phase).toBe("applying");
  });

  it("APPLYING_FINISHED only fires from applying", () => {
    const stale = proofreadReducer(createInitialProofreadState(), {
      type: "APPLYING_FINISHED",
    });
    expect(stale.phase).toBe("idle");

    const live = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0"],
        proposals: [proposal("a:0")],
        at: "now",
      },
      { type: "APPLYING_STARTED" },
      { type: "APPLYING_FINISHED" },
    ]);
    expect(live.phase).toBe("review");
  });

  it("RUN_SUCCEEDED on a single requested ID only replaces THAT card", () => {
    // Wave's load-bearing invariant: per-paragraph re-run must not touch
    // sibling cards.
    const after = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0", "b:10", "c:20"],
        proposals: [proposal("a:0", "v1"), proposal("b:10"), proposal("c:20")],
        at: "t1",
      },
      { type: "ACCEPT_PROPOSAL", id: "b:10" },
      { type: "MARK_OUTDATED", id: "a:0" },
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0"],
        proposals: [proposal("a:0", "v2")],
        at: "t2",
      },
    ]);
    expect(after.proposals["a:0"]?.after).toBe("v2");
    expect(after.proposals["b:10"]).toBeDefined();
    expect(after.proposals["c:20"]).toBeDefined();
    // The re-run cleared outdated/applied for a:0 — but b:10's applied
    // membership is untouched.
    expect(after.outdated.has("a:0")).toBe(false);
    expect(after.applied.has("b:10")).toBe(true);
  });

  it("RUN_SUCCEEDED dropping a paragraph from the cache when LLM returns 0 proposals", () => {
    const after = reduceAll([
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0"],
        proposals: [proposal("a:0")],
        at: "t1",
      },
      {
        type: "RUN_SUCCEEDED",
        requestedIds: ["a:0"],
        proposals: [], // re-run found no issues
        at: "t2",
      },
    ]);
    expect(after.proposals["a:0"]).toBeUndefined();
  });
});

describe("useProofread (hook integration)", () => {
  function fakeService(
    runImpl: ProofreadServiceLike["run"]
  ): ProofreadServiceLike {
    return { run: runImpl };
  }

  it("run() transitions idle → fetching → review on success", async () => {
    let resolveRun: (v: unknown) => void = () => undefined;
    const runPromise = new Promise((resolve) => {
      resolveRun = resolve;
    });
    const service = fakeService(() => runPromise as Promise<never>);
    const { result } = renderHook(() =>
      useProofread({ service, now: () => "2026-06-01T00:00:00.000Z" })
    );

    expect(result.current.state.phase).toBe("idle");

    let runFinished: ReturnType<typeof result.current.run> | undefined;
    act(() => {
      runFinished = result.current.run([paragraphRequest("a:0", 0)]);
    });
    expect(result.current.state.phase).toBe("fetching");

    await act(async () => {
      resolveRun({
        proposals: [proposal("a:0")],
        provider: "google",
        model: "gemini-2.5-flash",
      });
      await runFinished;
    });

    expect(result.current.state.phase).toBe("review");
    expect(result.current.state.proposals["a:0"]?.after).toBe("a:0-after");
    expect(result.current.state.lastRunAt).toBe("2026-06-01T00:00:00.000Z");
  });

  it("run() short-circuits empty paragraphs without dispatching", async () => {
    const run = vi.fn();
    const { result } = renderHook(() =>
      useProofread({ service: fakeService(run) })
    );
    await act(async () => {
      await result.current.run([]);
    });
    expect(run).not.toHaveBeenCalled();
    expect(result.current.state.phase).toBe("idle");
  });

  it("normalises ProofreadCapError into a `cap` global error", async () => {
    const service = fakeService(async () => {
      throw new ProofreadCapError("DOC_TOO_LARGE", 20000, 24812);
    });
    const { result } = renderHook(() => useProofread({ service }));
    await act(async () => {
      await result.current.run([paragraphRequest("a:0", 0)]);
    });
    expect(result.current.state.globalError).toEqual({
      kind: "cap",
      code: "DOC_TOO_LARGE",
      cap: 20000,
      received: 24812,
    });
    expect(result.current.state.phase).toBe("idle");
  });

  it("normalises ProofreadRateLimitError + ProofreadModelError correctly", async () => {
    const rateLimitedService = fakeService(async () => {
      throw new ProofreadRateLimitError("2026-06-01T00:30:00.000Z");
    });
    const { result: rl } = renderHook(() =>
      useProofread({ service: rateLimitedService })
    );
    await act(async () => {
      await rl.current.run([paragraphRequest("a:0")]);
    });
    expect(rl.current.state.globalError).toEqual({
      kind: "rate-limit",
      resetAt: "2026-06-01T00:30:00.000Z",
    });

    const modelService = fakeService(async () => {
      throw new ProofreadModelError("schema parse failed", "details", 500);
    });
    const { result: m } = renderHook(() =>
      useProofread({ service: modelService })
    );
    await act(async () => {
      await m.current.run([paragraphRequest("a:0")]);
    });
    expect(m.current.state.globalError).toEqual({
      kind: "model",
      message: "schema parse failed",
      status: 500,
    });
  });

  it("runParagraph failure is per-paragraph scoped, not global", async () => {
    const service = fakeService(async () => {
      throw new ProofreadModelError("transient", undefined, 503);
    });
    const { result } = renderHook(() => useProofread({ service }));
    await act(async () => {
      await result.current.runParagraph(paragraphRequest("a:0"));
    });
    expect(result.current.state.globalError).toBeNull();
    expect(result.current.state.errors["a:0"]?.kind).toBe("model");
  });

  it("_acceptAllStateOnly counts skipped outdated/ignored/applied and dispatches per pending id", async () => {
    const service = fakeService(async () => ({
      proposals: [
        proposal("a:0"),
        proposal("b:10"),
        proposal("c:20"),
        proposal("d:30"),
      ],
      provider: "google",
      model: "gemini-2.5-flash",
    }));
    const { result } = renderHook(() => useProofread({ service }));
    await act(async () => {
      await result.current.run([
        paragraphRequest("a:0", 0),
        paragraphRequest("b:10", 10),
        paragraphRequest("c:20", 20),
        paragraphRequest("d:30", 30),
      ]);
    });

    act(() => {
      result.current.markOutdated("a:0");
      result.current.ignoreCard("b:10");
      result.current.acceptCard("c:20");
    });

    let outcome:
      | ReturnType<typeof result.current._acceptAllStateOnly>
      | undefined;
    act(() => {
      outcome = result.current._acceptAllStateOnly();
    });

    expect(outcome).toEqual({
      acceptedIds: ["d:30"],
      skippedOutdated: 1,
      skippedIgnored: 1,
      skippedApplied: 1,
    });
    expect(result.current.state.applied.has("d:30")).toBe(true);
    // a:0 stays outdated, NOT silently applied (FR-004 contract).
    expect(result.current.state.applied.has("a:0")).toBe(false);
  });

  it("rerun replaces only the targeted paragraph's proposal", async () => {
    const responses: Array<{
      proposals: ProofreadProposal[];
      provider: string;
      model: string;
    }> = [
      {
        proposals: [proposal("a:0", "v1"), proposal("b:10", "v1")],
        provider: "google",
        model: "gemini-2.5-flash",
      },
      {
        proposals: [proposal("a:0", "v2")],
        provider: "google",
        model: "gemini-2.5-flash",
      },
    ];
    let call = 0;
    const service = fakeService(async () => {
      const next = responses[call++];
      if (!next) throw new Error("Unexpected service call");
      return next;
    });
    const { result } = renderHook(() => useProofread({ service }));

    await act(async () => {
      await result.current.run([
        paragraphRequest("a:0", 0),
        paragraphRequest("b:10", 10),
      ]);
    });
    act(() => {
      result.current.markOutdated("a:0");
    });
    expect(result.current.state.outdated.has("a:0")).toBe(true);

    await act(async () => {
      await result.current.rerun(paragraphRequest("a:0", 0));
    });

    expect(result.current.state.proposals["a:0"]?.after).toBe("v2");
    expect(result.current.state.proposals["b:10"]?.after).toBe("v1");
    expect(result.current.state.outdated.has("a:0")).toBe(false);
  });

  it("pendingIds returns the ordered set minus accepted / ignored / outdated", async () => {
    const service = fakeService(async () => ({
      proposals: [proposal("b:10"), proposal("a:0"), proposal("c:20")],
      provider: "google",
      model: "gemini-2.5-flash",
    }));
    const { result } = renderHook(() => useProofread({ service }));
    await act(async () => {
      await result.current.run([
        paragraphRequest("a:0", 0),
        paragraphRequest("b:10", 10),
        paragraphRequest("c:20", 20),
      ]);
    });
    act(() => {
      result.current.ignoreCard("b:10");
    });
    // Ordered by offset (a < b < c); b filtered out by ignore.
    expect(result.current.pendingIds).toEqual(["a:0", "c:20"]);
    expect(result.current.orderedIds).toEqual(["a:0", "b:10", "c:20"]);
  });

  it("rejectAll resets state and clears active focus", async () => {
    const service = fakeService(async () => ({
      proposals: [proposal("a:0")],
      provider: "google",
      model: "gemini-2.5-flash",
    }));
    const { result } = renderHook(() => useProofread({ service }));
    await act(async () => {
      await result.current.run([paragraphRequest("a:0")]);
    });
    act(() => {
      result.current.focus("a:0");
      result.current.rejectAll();
    });
    expect(result.current.state.phase).toBe("idle");
    expect(result.current.state.activeId).toBeNull();
    expect(Object.keys(result.current.state.proposals)).toHaveLength(0);
  });

  it("setActiveOverlay mirrors the inline overlay paragraph id (T-25)", async () => {
    const { result } = renderHook(() => useProofread());
    expect(result.current.state.activeOverlayParagraphId).toBeNull();
    act(() => {
      result.current.setActiveOverlay("a:0");
    });
    expect(result.current.state.activeOverlayParagraphId).toBe("a:0");
    act(() => {
      result.current.setActiveOverlay("b:10");
    });
    // Single slot — overwriting replaces, no accumulation (one overlay at a time).
    expect(result.current.state.activeOverlayParagraphId).toBe("b:10");
    act(() => {
      result.current.setActiveOverlay(null);
    });
    expect(result.current.state.activeOverlayParagraphId).toBeNull();
  });

  it("whole-doc run() clears the inline overlay state (T-25 mutual exclusion)", async () => {
    const service = fakeService(async () => ({
      proposals: [proposal("a:0"), proposal("b:10")],
      provider: "google",
      model: "gemini-2.5-flash",
    }));
    const { result } = renderHook(() => useProofread({ service }));
    act(() => {
      result.current.setActiveOverlay("a:0");
    });
    expect(result.current.state.activeOverlayParagraphId).toBe("a:0");
    await act(async () => {
      await result.current.run([
        paragraphRequest("a:0"),
        paragraphRequest("b:10"),
      ]);
    });
    expect(result.current.state.activeOverlayParagraphId).toBeNull();
  });

  it("single-paragraph runParagraph keeps the inline overlay open (re-run preserves anchor)", async () => {
    const service = fakeService(async () => ({
      proposals: [proposal("a:0")],
      provider: "google",
      model: "gemini-2.5-flash",
    }));
    const { result } = renderHook(() => useProofread({ service }));
    act(() => {
      result.current.setActiveOverlay("a:0");
    });
    await act(async () => {
      await result.current.runParagraph(paragraphRequest("a:0"));
    });
    expect(result.current.state.activeOverlayParagraphId).toBe("a:0");
  });

  // ---------- W3 (refactor) — ProofreadRunResult contract ----------

  it("runParagraph resolves with ok:true and proposalCount=1 when a proposal is returned", async () => {
    const service = fakeService(async () => ({
      proposals: [proposal("a:0")],
      provider: "google",
      model: "gemini-2.5-flash",
    }));
    const { result } = renderHook(() => useProofread({ service }));
    let runResult: Awaited<
      ReturnType<typeof result.current.runParagraph>
    > | null = null;
    await act(async () => {
      runResult = await result.current.runParagraph(paragraphRequest("a:0"));
    });
    expect(runResult).toEqual({ ok: true, proposalCount: 1 });
  });

  it("runParagraph resolves with ok:true and proposalCount=0 when no proposal matches the request", async () => {
    // Service returns a proposal for a DIFFERENT paragraph — count for the
    // requested paragraph stays zero. This is the "Looks good." trigger.
    const service = fakeService(async () => ({
      proposals: [proposal("other:0")],
      provider: "google",
      model: "gemini-2.5-flash",
    }));
    const { result } = renderHook(() => useProofread({ service }));
    let runResult: Awaited<
      ReturnType<typeof result.current.runParagraph>
    > | null = null;
    await act(async () => {
      runResult = await result.current.runParagraph(paragraphRequest("a:0"));
    });
    expect(runResult).toEqual({ ok: true, proposalCount: 0 });
  });

  it("runParagraph resolves with ok:false on error (no Looks good. pill fired)", async () => {
    const service = fakeService(async () => {
      throw new ProofreadRateLimitError("2026-06-01T00:30:00.000Z");
    });
    const { result } = renderHook(() => useProofread({ service }));
    let runResult: Awaited<
      ReturnType<typeof result.current.runParagraph>
    > | null = null;
    await act(async () => {
      runResult = await result.current.runParagraph(paragraphRequest("a:0"));
    });
    expect(runResult).not.toBeNull();
    expect(runResult!.ok).toBe(false);
  });

  // ---------- W5 (refactor) — whole-doc run() returns the same result ----------
  // Pinned so the editor's auto-open-dock branch
  // (`if (result.ok && result.proposalCount > 0)`) can rely on the result.

  it("run() resolves with ok:true and proposalCount=count of requested-id matches", async () => {
    const service = fakeService(async () => ({
      // Two proposals returned, but only one matches a requested paragraph.
      proposals: [proposal("a:0"), proposal("orphan:99")],
      provider: "google",
      model: "gemini-2.5-flash",
    }));
    const { result } = renderHook(() => useProofread({ service }));
    let runResult: Awaited<ReturnType<typeof result.current.run>> | null = null;
    await act(async () => {
      runResult = await result.current.run([
        paragraphRequest("a:0", 0),
        paragraphRequest("b:10", 10),
      ]);
    });
    expect(runResult).toEqual({ ok: true, proposalCount: 1 });
  });

  it("run() resolves with ok:true and proposalCount=0 when no proposal matches", async () => {
    const service = fakeService(async () => ({
      proposals: [],
      provider: "google",
      model: "gemini-2.5-flash",
    }));
    const { result } = renderHook(() => useProofread({ service }));
    let runResult: Awaited<ReturnType<typeof result.current.run>> | null = null;
    await act(async () => {
      runResult = await result.current.run([paragraphRequest("a:0", 0)]);
    });
    expect(runResult).toEqual({ ok: true, proposalCount: 0 });
  });

  it("run() resolves with ok:false on transport error (dock stays closed)", async () => {
    const service = fakeService(async () => {
      throw new ProofreadRateLimitError("2026-06-01T00:30:00.000Z");
    });
    const { result } = renderHook(() => useProofread({ service }));
    let runResult: Awaited<ReturnType<typeof result.current.run>> | null = null;
    await act(async () => {
      runResult = await result.current.run([paragraphRequest("a:0", 0)]);
    });
    expect(runResult).not.toBeNull();
    expect(runResult!.ok).toBe(false);
  });

  it("run() with zero paragraphs short-circuits to ok:true, proposalCount=0", async () => {
    const runImpl = vi.fn();
    const { result } = renderHook(() =>
      useProofread({ service: fakeService(runImpl) })
    );
    let runResult: Awaited<ReturnType<typeof result.current.run>> | null = null;
    await act(async () => {
      runResult = await result.current.run([]);
    });
    expect(runResult).toEqual({ ok: true, proposalCount: 0 });
    expect(runImpl).not.toHaveBeenCalled();
  });
});
