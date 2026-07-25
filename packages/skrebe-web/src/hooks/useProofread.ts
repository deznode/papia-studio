/**
 * useProofread — state container for the spec-050 proofread review surface
 * (T-11). Pattern lifted from `ImportBundlePreviewModal`'s `idle → parsing
 * → preview → writing` machine and the data-models.md § 4 contract.
 *
 * Owns:
 * - The phase machine (idle / fetching / review / applying).
 * - Per-paragraph proposal cache + applied / ignored / outdated sets.
 * - Run-level + per-paragraph error envelope.
 * - Document-order helpers used by the rail's j/k navigation and accept-all.
 *
 * Does NOT own:
 * - CodeMirror dispatches — `applyCandidateInEditor` is the integration
 *   point, called from `ProposalRail` (T-17) and `ProposalCard`. The hook
 *   only transitions state; the rail wires editor side effects.
 * - Stale-range detection — `stale-detector.ts` (W4/T-23) subscribes to
 *   CM6 update transactions and calls `markOutdated(id)` here.
 *
 * Reducer is exported so tests can drive transitions directly without a
 * `renderHook` round-trip.
 */

"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";

import type { ReviewRecord } from "@papia/text-core";

import type { ProofreadProposal } from "@/lib/prompts";
import {
  proofreadService,
  ProofreadCapError,
  ProofreadModelError,
  ProofreadRateLimitError,
  type ProofreadOptions,
  type ProofreadParagraphRequest,
  type ProofreadServiceLike,
} from "@/services/proofreadService";

import {
  createInitialProofreadState,
  getProposalIdsInDocumentOrder,
  getProposalStatus,
  type ParagraphId,
  type ProofreadAcceptAllResult,
  type ProofreadAction,
  type ProofreadError,
  type ProofreadState,
} from "@/lib/proofread/types";
import { buildHunks } from "@/lib/editor/proofread-overlay";

// ---------- reducer (pure, exported for direct testing) ----------

export function proofreadReducer(
  state: ProofreadState,
  action: ProofreadAction
): ProofreadState {
  switch (action.type) {
    case "RUN_STARTED": {
      // T-25: whole-doc runs surface the rail and are mutually exclusive
      // with any active inline overlay. Single-paragraph (re-)runs keep
      // the overlay open so the same card the user clicked ✦ on stays
      // anchored under the new proposal.
      const activeOverlayParagraphId =
        action.mode === "whole-doc" ? null : state.activeOverlayParagraphId;
      return {
        ...state,
        phase: "fetching",
        globalError: null,
        activeOverlayParagraphId,
      };
    }

    case "RUN_SUCCEEDED": {
      // Replace cache for requested IDs ONLY. Sibling proposals are
      // untouched — this is the load-bearing invariant for single-paragraph
      // re-runs (T-11 acceptance: "per-paragraph re-run replacing only its
      // own card").
      const requestedSet = new Set(action.requestedIds);
      const nextProposals: Record<ParagraphId, ProofreadProposal> = {};
      for (const [id, proposal] of Object.entries(state.proposals)) {
        if (!requestedSet.has(id)) {
          nextProposals[id] = proposal;
        }
      }
      for (const proposal of action.proposals) {
        // Defense: the route already filters unknown IDs, but a sanity
        // check here keeps the cache from absorbing fabrications if the
        // server-side filter ever regresses.
        if (requestedSet.has(proposal.paragraphId)) {
          nextProposals[proposal.paragraphId] = proposal;
        }
      }

      const nextApplied = new Set(state.applied);
      const nextIgnored = new Set(state.ignored);
      const nextOutdated = new Set(state.outdated);
      const nextErrors = { ...state.errors };
      for (const id of action.requestedIds) {
        nextApplied.delete(id);
        nextIgnored.delete(id);
        nextOutdated.delete(id);
        delete nextErrors[id];
      }

      // activeId stays focused only if it still has a proposal post-run.
      const activeId =
        state.activeId && nextProposals[state.activeId] ? state.activeId : null;

      return {
        ...state,
        phase: "review",
        proposals: nextProposals,
        applied: nextApplied,
        ignored: nextIgnored,
        outdated: nextOutdated,
        errors: nextErrors,
        globalError: null,
        lastRunAt: action.at,
        activeId,
      };
    }

    case "RUN_FAILED": {
      if (action.scope === "paragraph") {
        const nextErrors = { ...state.errors, [action.id]: action.error };
        // Stay in review if other proposals exist; else fall to idle.
        const proposalCount = Object.keys(state.proposals).length;
        return {
          ...state,
          phase: proposalCount > 0 ? "review" : "idle",
          errors: nextErrors,
        };
      }
      // Global scope.
      const proposalCount = Object.keys(state.proposals).length;
      return {
        ...state,
        phase: proposalCount > 0 ? "review" : "idle",
        globalError: action.error,
      };
    }

    case "ACCEPT_PROPOSAL": {
      if (!state.proposals[action.id]) return state;
      // Idempotent — return same state if already applied and not ignored.
      // Otherwise a redundant dispatch (e.g. stale callback) re-creates the
      // Sets every time and triggers wasted re-renders + downstream effects.
      if (state.applied.has(action.id) && !state.ignored.has(action.id)) {
        return state;
      }
      const nextApplied = new Set(state.applied);
      nextApplied.add(action.id);
      const nextIgnored = new Set(state.ignored);
      nextIgnored.delete(action.id);
      // Don't clear outdated — accepting an outdated card is undefined; the
      // rail filters those out before dispatching.
      return { ...state, applied: nextApplied, ignored: nextIgnored };
    }

    case "IGNORE_PROPOSAL": {
      if (!state.proposals[action.id]) return state;
      if (state.ignored.has(action.id) && !state.applied.has(action.id)) {
        return state;
      }
      const nextIgnored = new Set(state.ignored);
      nextIgnored.add(action.id);
      const nextApplied = new Set(state.applied);
      nextApplied.delete(action.id);
      return { ...state, applied: nextApplied, ignored: nextIgnored };
    }

    case "EDIT_AND_ACCEPT": {
      const proposal = state.proposals[action.id];
      if (!proposal) return state;
      const nextProposals = {
        ...state.proposals,
        [action.id]: { ...proposal, after: action.after },
      };
      const nextApplied = new Set(state.applied);
      nextApplied.add(action.id);
      const nextIgnored = new Set(state.ignored);
      nextIgnored.delete(action.id);
      return {
        ...state,
        proposals: nextProposals,
        applied: nextApplied,
        ignored: nextIgnored,
      };
    }

    case "ACCEPT_HUNK": {
      const proposal = state.proposals[action.id];
      if (!proposal) return state;
      // Idempotent on terminal states — defense in depth against the
      // CM6 short-circuit so any dispatcher (tests, future kbd handler)
      // gets the same contract.
      if (
        state.applied.has(action.id) ||
        state.ignored.has(action.id) ||
        state.outdated.has(action.id)
      ) {
        return state;
      }
      const hunks = buildHunks(proposal.before, proposal.after);
      if (action.hunkIndex < 0 || action.hunkIndex >= hunks.length) {
        return state;
      }
      const h = hunks[action.hunkIndex]!;
      const newBefore =
        proposal.before.slice(0, h.beforeStart) +
        h.insText +
        proposal.before.slice(h.beforeEnd);
      // Last surviving hunk: paragraph is now complete → applied. Keep the
      // proposal record for `getProposalStatus` to read "applied". Also
      // clear the inline-overlay anchor — the page effect that drives
      // setProposalEffect would otherwise keep dispatching the now-applied
      // proposal back into the editor as a fresh overlay.
      if (hunks.length === 1) {
        const nextApplied = new Set(state.applied);
        nextApplied.add(action.id);
        const activeOverlayParagraphId =
          state.activeOverlayParagraphId === action.id
            ? null
            : state.activeOverlayParagraphId;
        return { ...state, applied: nextApplied, activeOverlayParagraphId };
      }
      // Multi-hunk: mutate proposal.before to the post-accept slice; keep
      // `after` intact so `buildHunks(new_before, after)` yields the
      // remaining hunks naturally. No splice/shift bookkeeping in state.
      const nextProposals = {
        ...state.proposals,
        [action.id]: { ...proposal, before: newBefore },
      };
      return { ...state, proposals: nextProposals };
    }

    case "REJECT_HUNK": {
      const proposal = state.proposals[action.id];
      if (!proposal) return state;
      if (
        state.applied.has(action.id) ||
        state.ignored.has(action.id) ||
        state.outdated.has(action.id)
      ) {
        return state;
      }
      const hunks = buildHunks(proposal.before, proposal.after);
      if (action.hunkIndex < 0 || action.hunkIndex >= hunks.length) {
        return state;
      }
      // Compute new `after` by applying every hunk EXCEPT the rejected one
      // to `before`. Apply in reverse to avoid offset shifts. When zero
      // surviving hunks → flip to ignored.
      let newAfter = proposal.before;
      for (let i = hunks.length - 1; i >= 0; i--) {
        if (i === action.hunkIndex) continue;
        const h = hunks[i]!;
        newAfter =
          newAfter.slice(0, h.beforeStart) +
          h.insText +
          newAfter.slice(h.beforeEnd);
      }
      if (newAfter === proposal.before) {
        const nextIgnored = new Set(state.ignored);
        nextIgnored.add(action.id);
        const activeOverlayParagraphId =
          state.activeOverlayParagraphId === action.id
            ? null
            : state.activeOverlayParagraphId;
        return { ...state, ignored: nextIgnored, activeOverlayParagraphId };
      }
      const nextProposals = {
        ...state.proposals,
        [action.id]: { ...proposal, after: newAfter },
      };
      return { ...state, proposals: nextProposals };
    }

    case "MARK_OUTDATED": {
      if (!state.proposals[action.id]) return state;
      // Idempotent — already outdated and not lingering in applied. Without
      // this guard, a redundant MARK_OUTDATED (e.g. fired by the stale
      // detector across re-publishes) returns a fresh `outdated` Set every
      // time and re-triggers every effect dep'd on state.
      if (state.outdated.has(action.id) && !state.applied.has(action.id)) {
        return state;
      }
      const nextOutdated = new Set(state.outdated);
      nextOutdated.add(action.id);
      // Rollback any prior accept — T-17 catches StaleProposalError and
      // dispatches MARK_OUTDATED after the apply has already been marked.
      const nextApplied = new Set(state.applied);
      nextApplied.delete(action.id);
      return { ...state, applied: nextApplied, outdated: nextOutdated };
    }

    case "FOCUS_PROPOSAL":
      return { ...state, activeId: action.id };

    case "APPLYING_STARTED": {
      // Enforce data-models.md § 4: only `review → applying`.
      if (state.phase !== "review") return state;
      return { ...state, phase: "applying" };
    }

    case "APPLYING_FINISHED": {
      // Enforce `applying → review`.
      if (state.phase !== "applying") return state;
      return { ...state, phase: "review" };
    }

    case "SET_OVERLAY":
      // T-25: page-level CM6 listener mirrors the active inline overlay
      // back into React. Replacing the value enforces the "one overlay at
      // a time" contract on the React side; the CM6 side's `proposalField`
      // already enforces it in the editor (single state slot).
      if (state.activeOverlayParagraphId === action.id) return state;
      return { ...state, activeOverlayParagraphId: action.id };

    case "HYDRATE": {
      // Restore from the unified `DocumentBundle.review` record (spec 058).
      // Start from a fresh initial state so we don't carry transient runtime
      // fields (phase, errors, overlay) across a reload, then layer in the
      // persisted bits. Only proofread-provenance proposals rehydrate the
      // proofread cache; `applied` stays empty (the accepted text edit already
      // lives in `bundle.target.text`); `outdated` stays empty (re-derived on
      // the next CM6 update).
      const base = createInitialProofreadState();
      const nextProposals: Record<ParagraphId, ProofreadProposal> = {};
      for (const p of action.review.pendingProposals) {
        if (p.provenance !== "proofread") continue;
        nextProposals[p.paragraphId] = {
          paragraphId: p.paragraphId,
          before: p.before,
          after: p.after,
          rationale: p.rationale,
          categories: p.categories as ProofreadProposal["categories"],
          ruleIds: p.ruleIds,
        };
      }
      const ignored = new Set<ParagraphId>();
      for (const [pid, unit] of Object.entries(action.review.units)) {
        if (unit.ignored) ignored.add(pid);
      }
      return {
        ...base,
        proposals: nextProposals,
        ignored,
        lastRunAt: action.review.lastRunAt ?? null,
      };
    }

    case "CLEAR_ALL":
      return createInitialProofreadState();

    case "CLEAR_PARAGRAPH": {
      const { [action.id]: _removed, ...rest } = state.proposals;
      const nextApplied = new Set(state.applied);
      nextApplied.delete(action.id);
      const nextIgnored = new Set(state.ignored);
      nextIgnored.delete(action.id);
      const nextOutdated = new Set(state.outdated);
      nextOutdated.delete(action.id);
      const nextErrors = { ...state.errors };
      delete nextErrors[action.id];
      return {
        ...state,
        proposals: rest,
        applied: nextApplied,
        ignored: nextIgnored,
        outdated: nextOutdated,
        errors: nextErrors,
        activeId: state.activeId === action.id ? null : state.activeId,
      };
    }

    default:
      return state;
  }
}

// ---------- error normalisation ----------

function normalizeError(err: unknown): ProofreadError {
  if (err instanceof ProofreadCapError) {
    return {
      kind: "cap",
      code: err.code,
      cap: err.cap,
      received: err.received,
    };
  }
  if (err instanceof ProofreadRateLimitError) {
    return { kind: "rate-limit", resetAt: err.resetAt };
  }
  if (err instanceof ProofreadModelError) {
    return {
      kind: "model",
      message: err.message,
      status: err.status,
    };
  }
  return {
    kind: "network",
    message: err instanceof Error ? err.message : String(err),
  };
}

/**
 * W3 (refactor) — outcome returned by `runParagraph` / `rerun` so callers
 * can react to zero-result single-paragraph runs (e.g. `Looks good.`
 * pill). `proposalCount` is the number of returned proposals whose
 * `paragraphId` matched the requested set — proposals returned for
 * unrelated paragraphs are excluded.
 */
export type ProofreadRunResult =
  | { ok: true; proposalCount: number }
  | { ok: false; error: ProofreadError };

// ---------- hook options ----------

export interface UseProofreadOptions {
  /** Injectable service — defaults to the production transport. */
  service?: ProofreadServiceLike;
  /** Injectable clock for tests; defaults to `new Date().toISOString()`. */
  now?: () => string;
}

export interface UseProofread {
  state: ProofreadState;
  dispatch: React.Dispatch<ProofreadAction>;

  // Async drivers.
  /**
   * Whole-document run. Returns the same {@link ProofreadRunResult} shape
   * as `runParagraph` so the editor can branch on `proposalCount` — e.g.
   * spec-050 refactor W5 auto-opens the docked Proofread panel only when
   * a whole-doc run yields ≥1 proposal. Errors are still dispatched to
   * the reducer; callers usually `await` the promise and check `result.ok`.
   */
  run(
    paragraphs: ProofreadParagraphRequest[],
    options?: ProofreadOptions
  ): Promise<ProofreadRunResult>;
  runParagraph(
    paragraph: ProofreadParagraphRequest,
    options?: ProofreadOptions
  ): Promise<ProofreadRunResult>;
  rerun(
    paragraph: ProofreadParagraphRequest,
    options?: ProofreadOptions
  ): Promise<ProofreadRunResult>;

  // Sync state mutations.
  acceptCard(id: ParagraphId): void;
  ignoreCard(id: ParagraphId): void;
  editAndAccept(id: ParagraphId, after: string): void;
  markOutdated(id: ParagraphId): void;
  /**
   * PR #123 fix #4 — accept a single hunk of a multi-hunk proposal. The CM6
   * inline overlay calls this via `bridge.onAcceptHunk`. Mutates
   * `proposal.before` to the post-accept slice; when the last surviving
   * hunk is accepted, the paragraph flips to `applied`.
   */
  acceptHunk(id: ParagraphId, hunkIndex: number): void;
  /**
   * PR #123 fix #4 — reject a single hunk. Mutates `proposal.after` by
   * applying every other hunk to `before`; when the last surviving hunk is
   * rejected, the paragraph flips to `ignored`.
   */
  rejectHunk(id: ParagraphId, hunkIndex: number): void;
  /**
   * State-only bulk-accept: marks every pending proposal as `applied` and
   * returns skipped-by-category counts. Does NOT dispatch CodeMirror text
   * edits — the underscore prefix signals "internal/test fixture only".
   * Production callers want `handleProofreadAcceptAll` on the editor page,
   * which applies hunks via the CM6 view in document order, then mirrors
   * the result into this state machine via `acceptCard`. Calling this from
   * the UI would silently mark proposals applied without ever writing the
   * `after` text to the document.
   */
  _acceptAllStateOnly(): ProofreadAcceptAllResult;
  rejectAll(): void;
  focus(id: ParagraphId | null): void;
  /**
   * Mirror the CM6 inline overlay state into React (T-25). Pass `null` to
   * indicate no overlay; pass a `ParagraphId` to mark that paragraph as the
   * single active inline surface. Idempotent on no-change.
   */
  setActiveOverlay(id: ParagraphId | null): void;
  /**
   * Spec 058 (was spec 050 follow-up) — restore the reducer from the unified
   * `DocumentBundle.review` record. Called once per document load after the
   * bundle hydrates; subsequent calls within the same doc (e.g. mode flip) are
   * also safe — the reducer wipes runtime fields and re-applies the record.
   */
  hydrate(review: ReviewRecord): void;

  // Derived selectors (memoized).
  orderedIds: ParagraphId[];
  pendingIds: ParagraphId[];
  getStatus(id: ParagraphId): ReturnType<typeof getProposalStatus>;
}

// ---------- hook ----------

export function useProofread(options: UseProofreadOptions = {}): UseProofread {
  const service = options.service ?? proofreadService;
  // Memo the default clock so the `runWithMode` callback identity stays
  // stable across renders when the caller didn't pass a custom `now`.
  const defaultNow = useMemo(() => () => new Date().toISOString(), []);
  const now = options.now ?? defaultNow;

  const [state, dispatch] = useReducer(
    proofreadReducer,
    undefined,
    createInitialProofreadState
  );

  // Keep `state` snapshot accessible to async callbacks without re-binding
  // them on every render. `acceptAll` reads the live set membership through
  // this ref so the iteration sees the latest applied/ignored/outdated state
  // even when callers fire several dispatchers in one tick.
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const runWithMode = useCallback(
    async (
      mode: "single-paragraph" | "whole-doc",
      paragraphs: ProofreadParagraphRequest[],
      runOptions?: ProofreadOptions
    ): Promise<ProofreadRunResult> => {
      if (paragraphs.length === 0) return { ok: true, proposalCount: 0 };

      dispatch({ type: "RUN_STARTED", mode });
      try {
        const result = await service.run({
          mode,
          paragraphs,
          options: runOptions,
        });
        const requestedIds = paragraphs.map((p) => p.id);
        dispatch({
          type: "RUN_SUCCEEDED",
          requestedIds,
          proposals: result.proposals,
          at: now(),
        });
        // W3 (refactor) — count proposals attached to requested paragraphs
        // so the caller can fire the "Looks good." pill on zero-result
        // selection runs (refactor-wave-2-context.md Confession 2).
        const requestedSet = new Set(requestedIds);
        const proposalCount = result.proposals.filter((p) =>
          requestedSet.has(p.paragraphId)
        ).length;
        return { ok: true, proposalCount };
      } catch (err) {
        const error = normalizeError(err);
        const onlyParagraph =
          mode === "single-paragraph" && paragraphs.length === 1
            ? paragraphs[0]
            : undefined;
        if (onlyParagraph) {
          dispatch({
            type: "RUN_FAILED",
            scope: "paragraph",
            id: onlyParagraph.id,
            error,
          });
        } else {
          dispatch({ type: "RUN_FAILED", scope: "global", error });
        }
        return { ok: false, error };
      }
    },
    [service, now]
  );

  const run = useCallback<UseProofread["run"]>(
    (paragraphs, runOptions) =>
      runWithMode("whole-doc", paragraphs, runOptions),
    [runWithMode]
  );

  const runParagraph = useCallback<UseProofread["runParagraph"]>(
    (paragraph, runOptions) =>
      runWithMode("single-paragraph", [paragraph], runOptions),
    [runWithMode]
  );

  // `rerun` is functionally identical to `runParagraph`, but the explicit
  // name makes intent legible at the call site (T-12's ↻ Re-run button) and
  // gives us a hook to evolve the API later (e.g., preserve `ignored` state
  // across re-runs).
  const rerun = useCallback<UseProofread["rerun"]>(
    (paragraph, runOptions) => runParagraph(paragraph, runOptions),
    [runParagraph]
  );

  const acceptCard = useCallback<UseProofread["acceptCard"]>((id) => {
    dispatch({ type: "ACCEPT_PROPOSAL", id });
  }, []);

  const ignoreCard = useCallback<UseProofread["ignoreCard"]>((id) => {
    dispatch({ type: "IGNORE_PROPOSAL", id });
  }, []);

  const editAndAccept = useCallback<UseProofread["editAndAccept"]>(
    (id, after) => {
      dispatch({ type: "EDIT_AND_ACCEPT", id, after });
    },
    []
  );

  const markOutdated = useCallback<UseProofread["markOutdated"]>((id) => {
    dispatch({ type: "MARK_OUTDATED", id });
  }, []);

  const acceptHunk = useCallback<UseProofread["acceptHunk"]>(
    (id, hunkIndex) => {
      dispatch({ type: "ACCEPT_HUNK", id, hunkIndex });
    },
    []
  );

  const rejectHunk = useCallback<UseProofread["rejectHunk"]>(
    (id, hunkIndex) => {
      dispatch({ type: "REJECT_HUNK", id, hunkIndex });
    },
    []
  );

  const rejectAll = useCallback<UseProofread["rejectAll"]>(() => {
    dispatch({ type: "CLEAR_ALL" });
  }, []);

  const focus = useCallback<UseProofread["focus"]>((id) => {
    dispatch({ type: "FOCUS_PROPOSAL", id });
  }, []);

  const setActiveOverlay = useCallback<UseProofread["setActiveOverlay"]>(
    (id) => {
      dispatch({ type: "SET_OVERLAY", id });
    },
    []
  );

  const hydrate = useCallback<UseProofread["hydrate"]>((review) => {
    dispatch({ type: "HYDRATE", review });
  }, []);

  // Bulk-accept policy (T-11 acceptance: "skips cards with status ===
  // 'outdated' | 'ignored' | 'applied' and emits a count of skipped-outdated").
  // Reads the *current* state from the ref so the count is honest even
  // when callers fire it in the same tick as other dispatches. State-only —
  // see JSDoc on `UseProofread._acceptAllStateOnly` for the rationale and
  // the production-correct path (`handleProofreadAcceptAll`).
  const _acceptAllStateOnly = useCallback<
    UseProofread["_acceptAllStateOnly"]
  >(() => {
    const snapshot = stateRef.current;
    const ordered = getProposalIdsInDocumentOrder(snapshot);
    const accepted: ParagraphId[] = [];
    let skippedOutdated = 0;
    let skippedIgnored = 0;
    let skippedApplied = 0;

    for (const id of ordered) {
      if (snapshot.outdated.has(id)) {
        skippedOutdated += 1;
        continue;
      }
      if (snapshot.ignored.has(id)) {
        skippedIgnored += 1;
        continue;
      }
      if (snapshot.applied.has(id)) {
        skippedApplied += 1;
        continue;
      }
      accepted.push(id);
    }

    for (const id of accepted) {
      dispatch({ type: "ACCEPT_PROPOSAL", id });
    }

    return {
      acceptedIds: accepted,
      skippedOutdated,
      skippedIgnored,
      skippedApplied,
    };
  }, []);

  const orderedIds = useMemo(
    () => getProposalIdsInDocumentOrder(state),
    [state]
  );

  const pendingIds = useMemo(
    () =>
      orderedIds.filter(
        (id) =>
          !state.applied.has(id) &&
          !state.ignored.has(id) &&
          !state.outdated.has(id)
      ),
    [orderedIds, state.applied, state.ignored, state.outdated]
  );

  const getStatus = useCallback<UseProofread["getStatus"]>(
    (id) => getProposalStatus(state, id),
    [state]
  );

  return {
    state,
    dispatch,
    run,
    runParagraph,
    rerun,
    acceptCard,
    ignoreCard,
    editAndAccept,
    markOutdated,
    acceptHunk,
    rejectHunk,
    _acceptAllStateOnly,
    rejectAll,
    focus,
    setActiveOverlay,
    hydrate,
    orderedIds,
    pendingIds,
    getStatus,
  };
}
