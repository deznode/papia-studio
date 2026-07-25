# Wave 1 Context — 058 Editor Review Unification

**Spec:** 058-editor-review-unification · **Wave/PR:** 1 — text-core domain + schema migration
**Tasks:** T-01, T-02, T-03 (all COMPLETED) · **FRs:** FR-001, FR-002, FR-003
**Gate:** `pnpm build:core` clean · `pnpm test:core` → **1012 passed (56 files)**

---

## Feature Summary

Unify the two review subsystems (bilingual translate via `Segment.status`, monolingual
proofread via `PersistedProofread`) into one mode-agnostic review model. Wave 1 lands the
`@papia/text-core` foundation: the `Proposal`/`ReviewStatus`/`ReviewRecord` domain types, bundle
schema **v0.3 → v0.4** with a lossless read-time migration, and the paragraph-keyed review
reconciliation (`reconcileReview`).

## Architecture (this wave)

- New domain types in `bundle/types.ts`: `ReviewStatus` (`draft|edited|reviewed`),
  `ProposalCategory`, `ProposalHunk`, `Proposal` (with required `provenance`), `ReviewRecord`.
- `DocumentBundle.review?: ReviewRecord` added; `DocumentBundle.proofread?` **removed**.
- `BUNDLE_VERSION` `0.3 → 0.4`; `migrateV03toV04` folds both legacy stores into `review`.
- `segments.ts` review axis re-keyed off `Segment.status` onto `review.units[paragraphId]`
  (`reconcileReview` + `deriveReviewUnits`); `reconcileSegments`/`SegmentTransition`/
  `ReconcileResult` removed.

## Completed Work

| Task | Files                                                                 | Tests                               |
| ---- | --------------------------------------------------------------------- | ----------------------------------- |
| T-01 | `bundle/types.ts`, `bundle/index.ts`, `index.ts`                      | builds; types exported from root    |
| T-02 | `constants.ts`, `migrate.ts`(+test), `validate.ts`(+test), `types.ts` | `migrate.test.ts` 20 ✓ + validate ✓ |
| T-03 | `segments.ts`(+test), barrels                                         | `segments.test.ts` 20 ✓             |

`git diff --stat`: 10 files, +684 / −204. Placeholder grep (TODO/FIXME/NotImplementedError): **0**.

## Confessions — Wave 1

### T-01: Unified Proposal + ReviewStatus domain types

- **Shortcuts**: None.
- **Assumptions**: `ProposalHunk` mirrors `skrebe-editor`'s `ProofreadHunk`
  (`beforeStart`/`beforeEnd`/`insText`) field-for-field so `buildHunks`/decoration anchoring can
  operate on `Proposal` unchanged in T-04. Verified against `proofread-overlay.ts:71-78`.
- **Uncertainties**: None material.
- **Deviations**: None.

### T-02: Bundle schema v0.4 + migration + validation

- **Shortcuts**: `validateBundle` review-shape check is intentionally shallow (units is an object,
  `pendingProposals` is an array) — matches the hand-written, non-Zod posture of the existing validator.
- **Assumptions**: `migrateBundle` stays **synchronous** (called from the sync `validateBundle` and
  from `idb-adapter.load`). Therefore the canonical `paragraphId` (`hash:offset`, async SHA-1) cannot
  be computed during migration.
- **Uncertainties**: Clean v0.3 bundles now migrate to a **new** v0.4 object (version bumped) rather
  than passing through by reference. Updated the `validate.test.ts` identity fixtures to v0.4 and the
  v0.2 chain assertions to `0.4`. Confirmed `idb-adapter`/`export.ts`/`fs-adapter` only consume the
  return value (no reference-identity dependency).
- **Deviations** ⚠️ **(LEAD RISK — flag at checkpoint)**: The **bilingual** segment-status fold keys
  `review.units` by the **legacy `Segment.id`**, not the canonical `hash:offset` paragraphId, because
  hashing is async and migration is sync. The status is preserved losslessly into the record, but a
  migrated bilingual bundle's unit keys won't line up with the paragraphId keys the runtime
  `reconcileReview` produces until the bilingual decoration wiring re-derives them. **Bridging
  migrated segment-id keys → paragraphId keys is an explicit Wave 5 (T-09) follow-up.** The
  **monolingual** fold is fully canonical (proposals/ignored already carry paragraphIds). Mitigation
  to consider at the gate: a one-time async re-key on first bilingual load, or accept the
  re-derive-on-first-edit behavior (statuses surface again once the editor reconciles).

### T-03: Re-key segment reconciliation to review.units

- **Shortcuts**: None.
- **Assumptions**: Callers reconstruct the ordered `ReviewUnitState[]` (prior) from the stored
  `review.units` + previous paragraph order. That caller is built in Wave 4/5; the pure function +
  tests are complete now.
- **Uncertainties**: None — the offset-shift edge (editing an earlier paragraph shifts later offsets)
  is covered by tests.
- **Deviations**: **Design refinement beyond the literal plan.** `reconcileReview` matches prior↔current
  by the **content-hash component** of `paragraphId` (offset-independent), not the full `hash:offset`.
  Reason: a full-id match made every paragraph after an edit appear "edited" (offset shift → new id →
  spurious `reviewed`→`edited`). Hash-component matching keeps `reviewed` status stable across both
  whitespace-only edits and downstream offset shifts, downgrading only genuinely content-changed
  paragraphs. This directly resolves spec Open Question #1 / Risk #1.

## Deferred cross-package breakage (expected per the unify-first plan)

These compile against text-core but are **not built/tested by the Wave 1 gate** (text-core only).
Resolved by later waves on this same branch:

- `skrebe-editor/src/hooks/useSegments.ts` — imports the now-removed `reconcileSegments` and writes
  `Segment.status`. Re-pointed when the approval path moves to `review.units` (Wave 5, T-09).
- `skrebe-web` `editor/[id]/page.tsx` + both `segment-decorations.ts` — read `bundle.proofread` and
  `Segment.status`. Re-pointed in Wave 3 (T-06, proofread persistence bridge) and Wave 5 (T-09,
  decorations from `review.units`).

## Wave Review Result

Two-stage opus review (`--validate`):

- **Stage 1 — Spec Compliance: PASS.** Every FR-001/002/003 + T-01/02/03 acceptance criterion
  verified to file:line. `provenance` confirmed required; `ProposalCategory` a correct superset;
  `migrateV03toV04` lossless + non-mutating; zero `Segment.status` writes in `segments.ts`; tests
  assert the claimed behaviors. One **non-blocking CONCERN**: bilingual fold keys `review.units` by
  legacy `Segment.id` (the disclosed lead risk) — `validateBundle` won't catch the non-canonical key;
  migrated bilingual reviewed-status is not runtime-usable until the Wave 5 (T-09) bridge.
- **Stage 2 — Code Quality: PASS.** Confessed weak spots are contained and documented, not traps.
  `reconcileReview` hash-queue + positional pass traced correct for duplicate/insert/reorder/delete;
  `hashOf` parsing robust; barrels consistent (removed exports fully gone); tests use real SHA-1
  (genuine whitespace-vs-content discrimination). Minors (informational): duplicate-paragraph reconcile
  was untested → **test added** (`segments.test.ts`, now 1013 total); positional pass can conservatively
  mark a delete+insert-at-same-index paragraph `edited` (by-design, harmless); the bilingual-key latent
  gap is correctly flagged for Wave 5.

**Verdict: APPROVED.** Both stages PASS; the one Minor (duplicate-paragraph test) was addressed.
The lead-risk bilingual-key item is tracked for Wave 5 (T-09) and surfaced at the wave checkpoint.

Final gate: `pnpm test:core` → **1013 passed (56 files)**.

## Next Wave

**Wave 2 · PR2 — Source/Sink seams** (FR-004, FR-005), depends on T-02 + T-03:

- **T-04** (L): `ProposalSource` interface + `TranslateSource` + `ProofreadSource` in skrebe-editor.
- **T-05** (M): `ApprovalSink` interface + `BilingualSink` + `MonolingualSink`.

## Git State

- **Branch:** `spec/058-editor-review-unification`
- **Last commit:** `3a284cf` (Merge main) — Wave 1 changes are **uncommitted** in the working tree.
- **Diff:** 10 files, +684 / −204.

## Resume

```
/core:develop @arkhe/specs/058-editor-review-unification/
```
