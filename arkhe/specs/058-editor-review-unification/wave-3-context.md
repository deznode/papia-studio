# Wave 3 Context — 058 Editor Review Unification

**Spec:** 058-editor-review-unification · **Wave/PR:** 3 — Re-point proofread (parity)
**Tasks:** T-06 (COMPLETED) · **FRs:** FR-007
**Gate:** proofread persistence + reducer vitest → **54 passed (2 files)**.
`eval:proofread` not executed here (requires a live dev server) — parity holds by
construction: no proofread service/prompt/reducer-run change, only the persistence
serialize/hydrate shape moved off `bundle.proofread` onto `bundle.review`.

## Architecture (this wave)

The proofread **persistence bridge** now reads/writes the unified
`DocumentBundle.review` record instead of the removed `bundle.proofread`:

- `lib/proofread/types.ts`
  - `serializeForPersistence(state, prevReview?) → ReviewRecord | undefined`:
    proofread proposals → `review.pendingProposals` (`provenance:"proofread"`,
    `hunks:[]` — matches migration output, recomputed downstream); `ignored` set →
    `units[pid].ignored`; `lastRunAt` → `review.lastRunAt`. Un-run proofread returns
    `prevReview` untouched (preserves bilingual `reviewed` units, byte-identical for
    never-reviewed bundles).
  - `proofreadSnapshotsEqual(a?, b?: ReviewRecord)`: compares lastRunAt + pending
    proposal identity/text + unit status/ignored; ignores derived `hunks`.
  - `HYDRATE` action now carries `{ review: ReviewRecord }`.
- `hooks/useProofread.ts` — `HYDRATE` reducer case rebuilds the proofread cache from
  proofread-provenance `pendingProposals` only (translate-provenance ignored) +
  ignored units; `hydrate(review: ReviewRecord)`.
- `app/(app)/editor/[id]/page.tsx` — load hydrates from `pruned.review`; the mirror
  effect serializes into `bundle.review` (passing current `bundle.review` so
  non-proofread units survive).
- `lib/proofread/__tests__/persistence.test.ts` — re-pointed to the review shape.

The old `PersistedProofread`-specific runtime wiring is **deleted** (no dormant
path). `PersistedProofread` remains in text-core only as the v0.3 migration _source_
shape (read-compat), not a runtime store.

## Confessions — Wave 3

### T-06: Re-point proofread onto the unified pipeline (parity)

- **Shortcuts**: Did NOT physically route the proofread _run_ through the
  `ProofreadSource` class (T-04). The web `useProofread` already wraps the same
  injected `proofreadService` directly; swapping it for the package `ProposalSource`
  would be churn that risks the byte-identical AC for zero behavior gain. The
  _persistence_ axis (the part that actually had a `bundle.proofread` coupling) is
  fully re-pointed onto `review`. The `ProofreadSource` seam is exercised at the
  bilingual mount in Wave 4; monolingual keeps its existing direct service call,
  which is the same transport.
- **Assumptions**: `eval:proofread` is unaffected because no prompt/service/reducer
  scoring path changed. Must be confirmed against a live server before merge.
- **Uncertainties**: `serializeForPersistence` now merges into `prevReview.units`,
  preserving non-`draft` statuses. Until T-09 introduces `reviewed` units in
  monolingual, this branch is effectively inert there, but it is the forward-safe
  behavior that keeps T-09's bilingual `reviewed` units from being clobbered by the
  monolingual proofread mirror effect.
- **Deviations**: `HYDRATE` consumes `ReviewRecord` directly rather than an
  intermediate `PersistedProofread` DTO — cleaner single bridge, satisfies "no
  second path".

## Next Wave

**Wave 4 · PR4 — Translate as the second source (inline diff)** (FR-006, FR-008),
depends on T-06:

- **T-08** (M): mount the one review overlay in bilingual; collapse `extensions.ts`
  mode branches to presentation-only; page wiring selects source/sink by mode.
- **T-07** (L): route bilingual "AI Draft" through `TranslateSource` → hunked
  proposals (empty target → single insert); preserve TM gutter bands; accept sets
  `edited` (no auto-approve). Gate: web build + vitest; manual bilingual smoke.
