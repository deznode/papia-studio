# ADR-0029: Unify translate + proofread into one review model (Proposal × ReviewStatus), bundle schema v0.4

**Date:** 2026-06-25
**Status:** Accepted (2026-06-25 proposed; accepted 2026-07-11 — spec [058-editor-review-unification](../../arkhe/specs/058-editor-review-unification/) shipped to `main` 2026-06-27)
**Deciders:** Joaquim Costa
**Amends/Extends:** ADR-0022 (monolingual proofread mode — supersedes its mode-specific proposal storage), the bilingual `Segment.status` review model (introduced pre-ADR)
**Related ADRs:** ADR-0021 (prompt-cache invariance), ADR-0023 (FS-mode is monolingual-only), ADR-0024 (embeddable skrebe-editor), ADR-0028 (Kriolu→Kriolu `prefer` policy — shipped Thread 2 of the same exploration)
**Related:** `docs/skrebe/30-research/editor-unification-exploration-2026-06-15.md` (Thread 1, backlog S12), `arkhe/specs/058-editor-review-unification/`

## Context

Skrebe has **one verb** — _the AI proposes, the human judges_ — implemented twice as two
unrelated subsystems: bilingual **translate** and monolingual **proofread** (ADR-0022). In doing
so the codebase welded together two concepts that are actually **orthogonal**:

| Concept           | What it is                                                                                             | Lives in today                                                    | Trapped in mode  |
| ----------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | ---------------- |
| **Proposal**      | an _ephemeral transaction_ — a suggested change to a span, accept/reject/edit per hunk, then discarded | `PersistedProofread.proposals` + `ActiveProposal`/`ProofreadHunk` | monolingual only |
| **Review status** | a _durable property of the text_ — "this paragraph is blessed/final"                                   | `Segment.status: draft\|edited\|approved`                         | bilingual only   |

Neither concept is mode-bound; the coupling is an accident of which feature shipped first, and
it directly causes two symptoms:

- proofread **re-checks already-clean paragraphs every run** — monolingual has no durable review
  status to mark a paragraph done;
- bilingual translate can only **wholesale-accept** an AI draft — it has no proposal primitive,
  only a binary write to `onTargetChange`.

A code audit confirmed the proposal machinery (hunk diffing, CM6 decoration anchoring, the
reducer, the rail UI, the injected service) is already text-agnostic and reused as-is; the
coupling is concentrated in page-level wiring, the `extensions.ts` mode conditionals, and the two
split persistence stores.

## Decision

**Promote both axes to first-class, mode-agnostic domain concepts, and express translate and
proofread as two thin configurations of one review pipeline.** Specifically:

1. **`Proposal`** (ephemeral) and **`ReviewStatus` = `draft|edited|reviewed`** (durable, keyed by
   `paragraphId`) become first-class types in `@papia/text-core`. `Proposal` carries
   `provenance: "translate" | "proofread"` — the only field that knows what seeded it.
2. **`ProposalSource`** is the generator seam: `TranslateSource` (seed = aligned source paragraph)
   and `ProofreadSource` (seed = current target) both produce `Proposal[]`. Translate stops being
   a special wholesale-replace path and _becomes a source_.
3. **`ApprovalSink`** is the side-effect seam: `BilingualSink` → the existing TM upsert
   (English-keyed, conf 1.0, alignment-guarded); `MonolingualSink` → log `{paragraphId, before,
after}` into the unused `ReviewEvent.data`. The English-keyed-vs-Kriolu-keyed asymmetry is
   contained inside the sink.
4. **Bundle schema v0.3 → v0.4**: one paragraph-keyed `review` record replaces the
   `Segment.status` ÷ `PersistedProofread` split. `Segment` is retained for ASR audio content
   (`start`/`end`/`confidence`) but loses the review axis. A lossless `migrateV03toV04` folds both
   old stores into `review`.
5. **One overlay + rail + approval gesture** mount in both modes; the existing proofread mode is
   **re-pointed onto this pipeline within the same body of work** (no parallel system persists).

Delivered as 5 dependency-ordered PRs (text-core domain+migration → Source/Sink seams →
re-point proofread (parity) → translate inline-diff → durable reviewed-status).

## Consequences

**Positive**

- Bilingual translate gains per-hunk inline diff; monolingual proofread gains the durable
  reviewed-marker that stops the re-check-clean-paragraphs waste — both _fall out of the model_.
- One reducer/overlay/rail/approval gesture; two thin sources + two thin sinks. Less surface, one
  place to evolve.
- Correct foundation for the S12 Step-3 feedback loop: the `MonolingualSink` already logs the
  signal; the recurrence-gated "save as rule?" consumer (writing the `prefer` policy from
  ADR-0028) plugs in without further refactor.

**Negative / costs**

- A bundle schema bump (v0.4) + migration + a ~20-file change across text-core, skrebe-editor, and
  skrebe-web. Mitigated by the sequenced-PR landing and the no-Dexie-bump / lazy-upgrade path.
- `paragraphId` hash-stability across edits/splits/merges becomes load-bearing for review status
  (lead implementation risk).

**Invariants preserved**

- **Prompt-cache invariance (ADR-0021):** `MonolingualSink` writes only local bundle state; both
  sources call the existing `/api/translate` and `/api/proofread` with unchanged request shapes —
  no prompt or API change.
- **FS-mode (ADR-0023):** `review` persistence is **IDB-only** in this spec, matching today's
  proofread behavior (the FS sidecar never persisted `bundle.proofread`). No regression.
- **Migration is lossless and backward-compatible read** (v0.3 bundles upgrade silently).

## Alternatives Considered

- **Piecemeal port** (copy the proofread overlay onto bilingual translate, leave proofread as-is).
  Rejected: doubles the surface, defers the real unification, and risks a "temporary" parallel
  path ossifying.
- **Throwaway experiment slice** (one path end-to-end behind a flag to test demand first).
  Rejected by the project owner — the unification is the goal, not an experiment.
- **Additive-on-top record** (add `review` without touching `Segment.status`/`PersistedProofread`).
  Rejected: re-creates the very split being removed.
- **Single atomic PR.** Rejected: a ~20-file cross-package diff is unreviewable/un-bisectable;
  sequenced PRs deliver the same complete unification with proofread migrated mid-sequence.
