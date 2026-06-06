/**
 * useProofread — state container for the proofread review surface (spec 051,
 * T-15; originally spec-050 T-11).
 *
 * ENHANCE: the host hook imported the production `proofreadService` singleton,
 * the reducer types, and `buildHunks` from skrebe-web modules. T-15 cuts those:
 *  - the service is **injected** (`options.service`) — the package ships no
 *    production transport, so a lint-only consumer that never proofreads gets a
 *    clear-throwing stub by default;
 *  - reducer types come from `../proofread/types` (package-local);
 *  - the service contract + error classes come from `../proofread/service`;
 *  - `buildHunks` comes from the package's `../editor/proofread-overlay`.
 *
 * The reducer is exported so tests can drive transitions directly.
 */

"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type Dispatch,
} from "react";

import {
  type ProofreadProposal,
  createInitialProofreadState,
  getProposalIdsInDocumentOrder,
  getProposalStatus,
  type ParagraphId,
  type ProofreadAcceptAllResult,
  type ProofreadAction,
  type ProofreadError,
  type ProofreadState,
} from "../proofread/types";
import {
  ProofreadCapError,
  ProofreadModelError,
  ProofreadRateLimitError,
  type ProofreadOptions,
  type ProofreadParagraphRequest,
  type ProofreadServiceLike,
} from "../proofread/service";
import { buildHunks } from "../editor/proofread-overlay";

// ---------- reducer (pure, exported for direct testing) ----------

export function proofreadReducer(
  state: ProofreadState,
  action: ProofreadAction
): ProofreadState {
  switch (action.type) {
    case "RUN_STARTED": {
      // Whole-doc runs surface the rail and are mutually exclusive with any
      // active inline overlay. Single-paragraph (re-)runs keep the overlay
      // open so the same card the user clicked ✦ on stays anchored.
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
      // Replace cache for requested IDs ONLY. Sibling proposals are untouched —
      // the load-bearing invariant for single-paragraph re-runs.
      const requestedSet = new Set(action.requestedIds);
      const nextProposals: Record<ParagraphId, ProofreadProposal> = {};
      for (const [id, proposal] of Object.entries(state.proposals)) {
        if (!requestedSet.has(id)) {
          nextProposals[id] = proposal;
        }
      }
      for (const proposal of action.proposals) {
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
        const proposalCount = Object.keys(state.proposals).length;
        return {
          ...state,
          phase: proposalCount > 0 ? "review" : "idle",
          errors: nextErrors,
        };
      }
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
      if (state.applied.has(action.id) && !state.ignored.has(action.id)) {
        return state;
      }
      const nextApplied = new Set(state.applied);
      nextApplied.add(action.id);
      const nextIgnored = new Set(state.ignored);
      nextIgnored.delete(action.id);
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
      // Idempotent on terminal states.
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
      // Last surviving hunk: paragraph is now complete → applied.
      if (hunks.length === 1) {
        const nextApplied = new Set(state.applied);
        nextApplied.add(action.id);
        const activeOverlayParagraphId =
          state.activeOverlayParagraphId === action.id
            ? null
            : state.activeOverlayParagraphId;
        return { ...state, applied: nextApplied, activeOverlayParagraphId };
      }
      // Multi-hunk: mutate proposal.before to the post-accept slice.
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
      // Apply every hunk EXCEPT the rejected one, in reverse to avoid shifts.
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
      // Idempotent — already outdated and not lingering in applied.
      if (state.outdated.has(action.id) && !state.applied.has(action.id)) {
        return state;
      }
      const nextOutdated = new Set(state.outdated);
      nextOutdated.add(action.id);
      const nextApplied = new Set(state.applied);
      nextApplied.delete(action.id);
      return { ...state, applied: nextApplied, outdated: nextOutdated };
    }

    case "FOCUS_PROPOSAL":
      return { ...state, activeId: action.id };

    case "APPLYING_STARTED": {
      if (state.phase !== "review") return state;
      return { ...state, phase: "applying" };
    }

    case "APPLYING_FINISHED": {
      if (state.phase !== "applying") return state;
      return { ...state, phase: "review" };
    }

    case "SET_OVERLAY":
      if (state.activeOverlayParagraphId === action.id) return state;
      return { ...state, activeOverlayParagraphId: action.id };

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
 * Outcome returned by `runParagraph` / `rerun` so callers can react to
 * zero-result single-paragraph runs (e.g. `Looks good.` pill). `proposalCount`
 * counts only proposals whose `paragraphId` matched the requested set.
 */
export type ProofreadRunResult =
  | { ok: true; proposalCount: number }
  | { ok: false; error: ProofreadError };

// ---------- hook options ----------

export interface UseProofreadOptions {
  /**
   * Injectable service. The package ships no production transport — a consumer
   * that never proofreads can omit this; calling `run`/`runParagraph` without
   * a service rejects with a clear dev error.
   */
  service?: ProofreadServiceLike;
  /** Injectable clock for tests; defaults to `new Date().toISOString()`. */
  now?: () => string;
}

export interface UseProofread {
  state: ProofreadState;
  dispatch: Dispatch<ProofreadAction>;

  // Async drivers.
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
  acceptHunk(id: ParagraphId, hunkIndex: number): void;
  rejectHunk(id: ParagraphId, hunkIndex: number): void;
  /**
   * State-only bulk-accept: marks every pending proposal `applied` and returns
   * skipped-by-category counts. Does NOT dispatch CodeMirror text edits — the
   * underscore prefix signals "internal/test fixture only".
   */
  _acceptAllStateOnly(): ProofreadAcceptAllResult;
  rejectAll(): void;
  focus(id: ParagraphId | null): void;
  setActiveOverlay(id: ParagraphId | null): void;

  // Derived selectors (memoized).
  orderedIds: ParagraphId[];
  pendingIds: ParagraphId[];
  getStatus(id: ParagraphId): ReturnType<typeof getProposalStatus>;
}

/** Default service: rejects clearly when proofread is used without injection. */
const noProofreadService: ProofreadServiceLike = {
  run() {
    return Promise.reject(
      new ProofreadModelError(
        "No proofread service injected. Pass `adapters`/`service` to enable proofread, or disable the feature."
      )
    );
  },
};

// ---------- hook ----------

export function useProofread(options: UseProofreadOptions = {}): UseProofread {
  const service = options.service ?? noProofreadService;
  const defaultNow = useMemo(() => () => new Date().toISOString(), []);
  const now = options.now ?? defaultNow;

  const [state, dispatch] = useReducer(
    proofreadReducer,
    undefined,
    createInitialProofreadState
  );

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
    orderedIds,
    pendingIds,
    getStatus,
  };
}
