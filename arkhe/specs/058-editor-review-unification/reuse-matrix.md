# Reuse Matrix — 058 Editor Review Unification

**Phase 0 output.** Classifies existing implementations as REUSE / ENHANCE / CREATE, grounded
in two component traces (monolingual proposal system, bilingual approve-segment system) plus an
integration-point audit (Segment.status consumers, PersistedProofread consumers, migration seam,
Dexie, FS sidecar). All references are file:line.

---

## REUSE (use as-is — confirmed mode-agnostic)

| Component                 | File:line                                                                                               | Why reusable                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Hunk diffing              | `skrebe-editor/src/editor/proofread-overlay.ts:184-217` (`buildHunks`)                                  | Pure string→hunk diff (fast-diff); no mode/pane knowledge                              |
| Decoration anchoring      | `proofread-overlay.ts:382-431` (`buildDecorationSet`)                                                   | Offset + before-length math only                                                       |
| Proposal reducer          | `skrebe-editor/src/hooks/useProofread.ts` (ACCEPT_HUNK/REJECT_HUNK/MARK_OUTDATED)                       | No pane awareness; operates on paragraphId + before/after                              |
| Rail UI                   | `skrebe-web/src/components/proofread/{ProposalRail,ProposalCard,ProofreadPopover,ProofreadToolbar}.tsx` | Presentational; take generic proposals + callbacks                                     |
| Service injection pattern | `skrebe-editor/src/proofread/service.ts`                                                                | Host-injected service taking opaque text strings                                       |
| Paragraph segmentation    | `text-core/src/bundle/segments.ts:40-63` (`deriveSegments`)                                             | Both modes already blank-line segment                                                  |
| Paragraph identity        | `text-core/src/tokenizer/paragraph-hash.ts:74-79` (`paragraphId`)                                       | The single identity the unified model adopts                                           |
| Dexie storage             | `skrebe-web/src/lib/storage/db.ts:250-441` (bundles table)                                              | Blob-stored; indexed only on `meta.id/updatedAt/archived` → **no Dexie bump for v0.4** |
| Lazy IDB upgrade          | `skrebe-web/src/lib/storage/idb-adapter.ts:39-68`                                                       | `migrateBundle` on load + write-back already handles schema upgrades                   |
| TM upsert                 | `skrebe-web/src/lib/storage/translation-memory.ts:30-60`                                                | Becomes the body of `BilingualSink` unchanged                                          |
| TM alignment guard        | `skrebe-editor/src/hooks/useTMIngestion.ts:149-155`                                                     | Preserved inside `BilingualSink`                                                       |

## ENHANCE (extend existing — the unification work)

| Component                       | File:line                                                                                                                                                      | Change                                                                                                                        |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Bundle types                    | `text-core/src/bundle/types.ts:61,69-91,147-168`                                                                                                               | Add `Proposal`/`ReviewStatus`/`ReviewRecord`; add `review?`; remove `proofread?`; remove status from review axis of `Segment` |
| Version constant                | `text-core/src/bundle/constants.ts:6`                                                                                                                          | `BUNDLE_VERSION '0.3' → '0.4'`                                                                                                |
| Migration                       | `text-core/src/bundle/migrate.ts:9-18`                                                                                                                         | Add `migrateV03toV04` (folds `target.segments[].status` + `proofread.*` into `review`)                                        |
| Hand-written validator          | `text-core/src/bundle/validate.ts:24-70`                                                                                                                       | Accept v0.4; validate optional `review`. **(Bundle-level validation is hand-written, NOT Zod — spec corrected.)**             |
| Segment reconciliation          | `text-core/src/bundle/segments.ts:2,17-21,103,111-143` (`reconcileSegments`, `SegmentTransition`)                                                              | Re-key review status to `review.units[paragraphId]`                                                                           |
| Segment decorations (×2 copies) | `skrebe-editor/src/editor/segment-decorations.ts` + `skrebe-web/src/lib/editor/segment-decorations.ts`                                                         | Drive line classes from `review.units` (status type → `ReviewStatus`)                                                         |
| Approve/unapprove hook          | `skrebe-editor/src/hooks/useSegments.ts:143,162,171`                                                                                                           | Write `review.units` instead of `Segment.status`; `approvedCount` → reviewed count                                            |
| Proofread persistence bridge    | `skrebe-web/src/lib/proofread/types.ts:189-238` (`serializeForPersistence`/`proofreadSnapshotsEqual`) + `useProofread.ts` HYDRATE + `page.tsx:460-461,877-879` | Read/write `review.pendingProposals` instead of `bundle.proofread`                                                            |
| CM6 extensions                  | `skrebe-editor/src/editor/extensions.ts:56,76-83,99-211`                                                                                                       | Mount review overlay in both modes; per-mode branches → presentation only                                                     |
| Bilingual AI-draft path         | `skrebe-web/src/components/EditorView.tsx:178-231` (`handleAutoTranslate`)                                                                                     | Route through `TranslateSource` → proposals (was wholesale `onTargetChange`)                                                  |
| Page wiring                     | `skrebe-web/src/app/(app)/editor/[id]/page.tsx:1207,2121-2369,2543-2560`                                                                                       | Select source/sink by mode; one shared reducer/overlay/rail                                                                   |

## CREATE (new — the seams)

| Component                                                          | Location                                              | Why new                                                                                |
| ------------------------------------------------------------------ | ----------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `Proposal` / `ReviewStatus` / `ReviewRecord` types                 | `text-core/src/bundle/`                               | The unified domain types (generalize, but new exports)                                 |
| `ProposalSource` interface + `TranslateSource` + `ProofreadSource` | `skrebe-editor/src/`                                  | The generator seam; `ProofreadSource` wraps existing service, `TranslateSource` is new |
| `ApprovalSink` interface + `BilingualSink` + `MonolingualSink`     | `skrebe-editor/src/`                                  | The side-effect seam; bodies reuse TM upsert / ReviewEvent log                         |
| `migrateV03toV04` + migration tests                                | `text-core/src/bundle/migrate.ts` + `migrate.test.ts` | New migration (mirror `v02Bundle()` factory pattern)                                   |

---

## Integration points / constraints surfaced

- **All 6 `Segment.status` consumers are review-path** (none ASR/export-only) → all migrate to `review.units`. `Segment` keeps `start/end/confidence` for ASR.
- **`segment-decorations.ts` is duplicated** in skrebe-editor and skrebe-web (spec 051 extraction artifact) — both must change together.
- **skrebe-editor proofread is in-memory only** (no HYDRATE); persistence is owned by the skrebe-web host → the `PersistedProofread`→`review.pendingProposals` migration touches **skrebe-web only**.
- **FS-mode never persisted `bundle.proofread`** (`sidecar.ts:122-158` whitelist excludes it; `sidecarSchema` is `.strict()`). **Scope decision (see checkpoint):** keep `review` persistence **IDB-only** in this spec (matching today's proofread behavior; no regression), and treat FS-mode `review` persistence (extend `splitBundleSidecar` whitelist + `sidecarSchema` + bump `SIDECAR_VERSION 1.0→1.1`) as a follow-up. Consistent with ADR-0023 (FS-mode is monolingual-only).
- **No external JSON fixtures** — migration tests use inline factory functions (`migrate.test.ts` `v02Bundle()` pattern).

## Spec corrections from this analysis

1. **FR-003 / Constraints:** bundle-level validation is **hand-written** (`validate.ts`), not Zod. Zod lives only in the FS sidecar schema. Fix the spec's "Zod validation accepts v0.4" line.
2. **FR-003 scope:** `review` persistence is **IDB-only** in this spec; FS-mode sidecar persistence is an explicit follow-up (proofread was never FS-persisted, so this is not a regression).
