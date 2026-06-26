# Editor Review Unification Specification

**ID:** 058-editor-review-unification
**Created:** 2026-06-25
**Status:** Complete
**Requires ADR:** Yes — a new ADR for the unified review model + bundle schema **v0.3 → v0.4** (amends [ADR-0022](../../../docs/adr/0022-monolingual-proofread-mode.md) and supersedes the bilingual-only `Segment.status` review model). Origin: [`docs/skrebe/30-research/editor-unification-exploration-2026-06-15.md`](../../../docs/skrebe/30-research/editor-unification-exploration-2026-06-15.md) (backlog **S12**).

---

## Overview

Skrebe has **one verb** — _the AI proposes, the human judges_ — implemented twice as two
unrelated subsystems (bilingual **translate**, monolingual **proofread**). In doing so the
codebase welded together two concepts that are actually **orthogonal**:

| Concept           | What it really is                                                                                                   | Lives today in                                                    | Trapped in mode  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------- |
| **Proposal**      | an _ephemeral transaction_ — "here's a suggested change to this span" (accept/reject/edit per hunk, then discarded) | `PersistedProofread.proposals` + `ActiveProposal`/`ProofreadHunk` | monolingual only |
| **Review status** | a _durable property of the text_ — "this paragraph is blessed/final"                                                | `Segment.status: draft\|edited\|approved`                         | bilingual only   |

Neither concept is inherently mode-bound. The coupling is an accident of which feature
shipped first, and it directly causes the two symptoms we want gone:

- proofread **re-checks already-clean paragraphs every run** — because monolingual has no
  durable review status to mark a paragraph done;
- bilingual translate **can only wholesale-accept** an AI draft — because it has no proposal
  primitive, only a binary write to `onTargetChange` (`EditorView.tsx:178-231`).

This spec **unifies the two into one machine**: both modes become thin configurations of a
single review pipeline. It is delivered as **one coherent body of work** (not a piecemeal
port and not a throwaway experiment) — proofread is migrated onto the shared model in the
same landing, so a second parallel system never exists, even temporarily.

**The payoff falls out of the model rather than being bolted on:** bilingual translate gains
per-hunk inline diff; monolingual proofread gains a durable "reviewed" marker that stops the
re-check waste; and both share **one approval hook** that the later feedback loop (S12 Step 3)
plugs into without further refactor.

---

## Goals

1. Promote **Proposal** (ephemeral) and **ReviewStatus** (durable) to first-class,
   mode-agnostic domain types in `@papia/text-core`.
2. Express **translate** and **proofread** as two `ProposalSource` implementations feeding
   one pipeline, and two `ApprovalSink` implementations consuming one approval gesture.
3. Reconcile the two split persistence stores (`Segment.status` ÷ `PersistedProofread`) into
   one paragraph-keyed `review` record on the bundle, with a backward-compatible migration.
4. Mount **one** overlay + **one** rail + **one** approval gesture in **both** modes.
5. Re-point the existing proofread mode onto the unified pipeline with **zero behavior change**
   (parity is the proof the abstraction holds).
6. Give bilingual translate the per-hunk inline-diff UX, and monolingual proofread the durable
   reviewed-marker, as consequences of (1)–(5).

---

## Domain Model

All five concepts are mode-agnostic and live in `@papia/text-core` (types) +
`@papia/skrebe-editor` (pipeline/UI). Names are normative.

### 1. ReviewUnit — single paragraph identity

The unit under review is a **blank-line paragraph**. Both modes already segment on blank
lines (`bundle/segments.ts:40-63` `deriveSegments`). Identity is `paragraphId` = `hash:offset`
(`tokenizer/paragraph-hash.ts:74-79`). This becomes the **single** paragraph identity,
retiring the dual scheme (opaque `Segment.id` reconciled-by-text vs `paragraphId`).

### 2. ReviewStatus — durable, both modes

```ts
type ReviewStatus = "draft" | "edited" | "reviewed";
```

Generalizes `Segment.status`, keyed by `paragraphId`, present in **both** modes. `reviewed`
replaces `approved` so one word fits both "TM-blessed" (bilingual) and "stop re-checking"
(monolingual). It is a durable property of the text, persisted on the bundle.

### 3. Proposal — ephemeral transaction

```ts
interface Proposal {
  paragraphId: string;
  before: string;
  after: string;
  hunks: ProposalHunk[]; // generalizes ProofreadHunk
  rationale: string;
  categories: ProposalCategory[]; // orthography | glossary | style | register | translation
  ruleIds: string[];
  provenance: "translate" | "proofread";
}
```

Generalizes `PersistedProofreadProposal` (`bundle/types.ts:75-82`) + the in-flight
`ActiveProposal`/`ProofreadHunk` (`proofread-overlay.ts:71-98`). `provenance` is the **only**
field that knows what seeded the proposal. Hunking (`buildHunks`, `proofread-overlay.ts:184-217`),
decoration anchoring (`buildDecorationSet`, `:382-431`), and the reducer
(`useProofread.ts`) are reused unchanged — the trace confirmed they are already text-agnostic.

### 4. ProposalSource — the generator seam

```ts
interface ProposalSource {
  generate(units: ReviewUnitInput[], ctx: ProposalContext): Promise<Proposal[]>;
}
```

- **`TranslateSource`** — seed each unit from the _aligned source paragraph_; calls
  `/api/translate`; `before` = current target paragraph (may be empty), `after` = AI Kriolu;
  `provenance: "translate"`.
- **`ProofreadSource`** — seed from the _current target_; calls `/api/proofread`;
  `before` = current target, `after` = corrected; `provenance: "proofread"`.

Both return the same `Proposal[]`. This **dissolves the wholesale-replace path**: translate
stops being a special branch in `handleAutoTranslate` and _becomes a source_ feeding the one
pipeline. Mirrors the existing injected-service pattern (`proofread/service.ts`).

### 5. ApprovalSink — the side-effect seam

```ts
interface ApprovalSink {
  onReviewed(
    unit: ReviewUnitInput,
    before: string,
    after: string
  ): Promise<void>;
}
```

- **`BilingualSink`** — `TranslationMemoryService.upsert` (English-keyed, confidence 1.0),
  preserving the source/target alignment guard (`useTMIngestion.ts:137-188`).
- **`MonolingualSink`** — append the before/after correction to `ReviewEvent.data` (the opaque
  field that already exists at `bundle/types.ts:187` and is currently unused). The
  recurrence-gated "save as rule?" UI that consumes this signal is **out of scope** (S12 Step 3).

The English-keyed-vs-Kriolu-keyed asymmetry the exploration flagged is **contained inside the
sink**, not smeared across the UI.

---

## Data Model & Schema Migration (bundle v0.3 → v0.4)

Reconcile the two split stores into one paragraph-keyed record on `DocumentBundle`:

```ts
interface ReviewRecord {
  lastRunAt?: string;
  units: Record<
    string /* paragraphId */,
    { status: ReviewStatus; ignored?: boolean }
  >;
  pendingProposals: Proposal[]; // resumable across reopen, like today's PersistedProofread.proposals
}

interface DocumentBundle {
  // ...existing fields...
  review?: ReviewRecord; // NEW (v0.4)
  // proofread?: PersistedProofread  → REMOVED (migrated into `review`)
}
```

- `Segment` is **not** deleted — it remains for ASR audio-aligned content (`start`/`end`/
  `confidence`, `bundle/types.ts:147-165`). Only the **review-status axis** moves off it onto
  `review.units`, decoupling "structured content" from "review state".
- **Migration** (in the existing `migrateBundle()` seam, run on read before validation):
  - bilingual `target.segments[].status` → `review.units[paragraphId].status`
    (`approved` → `reviewed`, `edited` → `edited`, `draft`/absent → `draft`);
  - `PersistedProofread.proposals` → `review.pendingProposals` (add `provenance: "proofread"`);
  - `PersistedProofread.ignored[]` → `review.units[pid].ignored = true`.
- Migration is **lossless and backward-compatible read**: v0.3 bundles upgrade silently; the
  serializer emits v0.4. (Pre-existing convention — bundles have migrated v0.2 → v0.3 before.)
  Concretely: the version SoT is `BUNDLE_VERSION` in `bundle/constants.ts:6`; dispatch lives in
  `bundle/migrate.ts:9-18` (add `migrateV03toV04`, mirroring the `migrateV02toV03` pattern);
  `bundle/validate.ts:24-70` is hand-written (no bundle-level Zod). **No Dexie version bump** —
  the `bundles` table is blob-stored (indexed only on `meta.id/updatedAt/archived`,
  `db.ts:250-441`); `migrateBundle()` runs in `idb-adapter.load()` and lazily writes back the
  upgraded record. The `Segment.status` review axis is consumed at exactly 6 sites, all
  review-path (incl. the duplicated `segment-decorations.ts` in _both_ skrebe-editor and
  skrebe-web); proofread persistence is owned by the skrebe-web host only (skrebe-editor's
  proofread state is in-memory, no HYDRATE).

---

## Requirements

### FR-001: Mode-agnostic Proposal domain type

**Description:** Introduce the unified `Proposal` + `ProposalHunk` + `ProposalCategory` types in
`@papia/text-core`, generalizing the proofread proposal/hunk shapes with a `provenance` field.
**Acceptance Criteria:**

- [ ] `Proposal`, `ProposalHunk`, `ProposalCategory` exported from text-core.
- [ ] `provenance: "translate" | "proofread"` present and required.
- [ ] Existing `buildHunks` / decoration anchoring operate on `Proposal` unchanged (no offset-math edits).
- [ ] Unit tests cover hunk-building parity with the prior `ProofreadProposal` path.

### FR-002: Mode-agnostic durable ReviewStatus keyed by paragraphId

**Description:** Introduce `ReviewStatus` (`draft|edited|reviewed`) addressed by `paragraphId`,
usable in both modes, replacing `Segment.status` as the review axis.
**Acceptance Criteria:**

- [ ] `ReviewStatus` type + a paragraph-keyed accessor live in text-core.
- [ ] `paragraphId` (`tokenizer/paragraph-hash.ts`) is the sole review identity; `Segment.id` is no longer consulted for review state.
- [ ] Setting/reading status is mode-independent (covered by tests in both modes).

### FR-003: Bundle schema v0.4 — unified `review` record + migration

**Description:** Add `review?: ReviewRecord`, remove `proofread`, move review status off `Segment`,
and migrate v0.3 bundles losslessly on read.
**Acceptance Criteria:**

- [ ] `DocumentBundle.review` added; `proofread` removed; `Segment.status` removed from the review path (field may remain deprecated/unused or be dropped — implementation plan decides).
- [ ] `migrateBundle()` upgrades v0.3 → v0.4: `target.segments[].status` and `PersistedProofread.{proposals,ignored}` fold into `review`.
- [ ] `approved` → `reviewed` mapping verified; `ignored` set preserved.
- [ ] Round-trip + migration tests: a v0.3 fixture (bilingual w/ approvals) and a v0.3 fixture (monolingual w/ proofread state) both upgrade with no data loss and re-serialize as v0.4.
- [ ] The hand-written `validateBundle()` accepts v0.4 and still reads v0.3 via migration. **(Bundle-level validation is hand-written in `bundle/validate.ts`, not Zod — Zod exists only in the FS sidecar schema.)**

### FR-004: ProposalSource interface + two implementations

**Description:** Define `ProposalSource` and implement `TranslateSource` and `ProofreadSource`,
both returning `Proposal[]`.
**Acceptance Criteria:**

- [ ] `ProposalSource` interface in skrebe-editor.
- [ ] `ProofreadSource` wraps the existing `/api/proofread` service, output identical (modulo `provenance`) to today's proposals.
- [ ] `TranslateSource` wraps `/api/translate`; for each paragraph it diffs current target vs AI output into a `Proposal` (`before` may be empty → single insert hunk).
- [ ] Neither source reads global editor mode; both are pure (units + context) → proposals.

### FR-005: ApprovalSink interface + two implementations

**Description:** Define `ApprovalSink` and implement `BilingualSink` (TM upsert, preserving the
alignment guard) and `MonolingualSink` (log before/after into `ReviewEvent.data`).
**Acceptance Criteria:**

- [ ] `ApprovalSink` interface in skrebe-editor.
- [ ] `BilingualSink` reproduces today's TM auto-write (confidence 1.0, `approved: true`, segment-keyed dedup, alignment guard from `useTMIngestion.ts:149-155`).
- [ ] `MonolingualSink` appends a structured `{paragraphId, before, after}` payload to a `ReviewEvent.data` entry; no glossary/dictionary write (that is Step 3, out of scope).
- [ ] Unapprove/revert path still deletes the TM entry by segment/paragraph key.

### FR-006: One review overlay + rail mounted in both modes

**Description:** Mount the single CM6 review overlay and the `ProposalRail` in both monolingual
and bilingual modes; collapse the monolingual-only conditionals to presentation-only.
**Acceptance Criteria:**

- [ ] `extensions.ts` mounts the review overlay regardless of mode; per-mode branches reduce to theme/line-numbers presentation (`extensions.ts:56,76-83,99-211`).
- [ ] `ProposalRail`/`ProposalCard`/`ProofreadPopover`/`ProofreadToolbar` render in both modes (already presentational — no fork).
- [ ] Page-level wiring (`page.tsx:2121-2369`) selects `ProposalSource`/`ApprovalSink` by mode; the reducer/overlay/rail are shared.

### FR-007: Proofread re-pointed onto the unified pipeline (parity)

**Description:** Monolingual proofread runs entirely through the unified domain
(ProposalSource = ProofreadSource, ApprovalSink = MonolingualSink) with **no user-visible change**.
**Acceptance Criteria:**

- [ ] Whole-doc and single-paragraph (✦) proofread runs produce identical proposals/UX to pre-058.
- [ ] `eval:proofread` regression harness passes unchanged.
- [ ] No second proofread code path remains (the old `PersistedProofread`-specific wiring is deleted, not left dormant).

### FR-008: Bilingual translate as a ProposalSource (inline diff)

**Description:** Bilingual "AI Draft" routes through `TranslateSource`; non-empty target
paragraphs render a per-hunk inline diff; empty target paragraphs apply as a single insert hunk.
**Acceptance Criteria:**

- [ ] Clicking "AI Draft" produces `Proposal[]` via `TranslateSource` instead of `onTargetChange(result.translation)` wholesale replace.
- [ ] Per-paragraph: empty `before` → single insert hunk (fast-accept); non-empty `before` → hunked diff the user reviews per-hunk.
- [ ] Whole-document run populates the rail with one proposal per changed paragraph (mirrors proofread whole-doc).
- [ ] Accepting hunks applies text and sets `ReviewStatus = "edited"`; it does **not** auto-approve (approval stays the separate gesture, FR-009).
- [ ] TM gutter band metadata (`segmentBands`/`segmentMatches`) still surfaces (no regression to the TM-hit indicators).

### FR-009: Durable reviewed-status surfaced in both modes

**Description:** A mode-agnostic approval gesture marks a paragraph `reviewed`; monolingual
skips re-checking `reviewed` paragraphs on subsequent runs; bilingual approval fires the TM sink.
**Acceptance Criteria:**

- [ ] One approval gesture (keyboard, mirroring the existing bilingual Cmd/Ctrl+Shift+Enter at `page.tsx:2543-2560`) sets `reviewed` in both modes.
- [ ] Monolingual whole-doc runs **exclude** `reviewed` paragraphs unless their text changed since (status downgrades `reviewed` → `edited` on edit).
- [ ] Bilingual approval invokes `BilingualSink` (TM upsert); monolingual approval invokes `MonolingualSink`.
- [ ] Reviewed paragraphs show a durable visual marker in both modes (reuse `segment-decorations.ts` line classes, now driven by `review.units`).

### FR-010: Mobile parity + accessibility

**Description:** The unified overlay/rail keeps the proofread mode's existing mobile + a11y posture in both modes.
**Acceptance Criteria:**

- [ ] Rail renders in the mobile `BottomSheet` for both modes (no new mobile chrome).
- [ ] Keyboard navigation + focus rings for hunk accept/reject and approval in both modes.
- [ ] axe-core scan on the editor in each mode passes (no new violations).

---

## Build Sequence

One coherent landing, dependency-ordered so proofread is never on a separate system:

1. **text-core domain + schema** — `Proposal`, `ReviewStatus`, `ReviewRecord`, schema v0.4,
   `migrateBundle` reconciliation, Zod, tests (FR-001/002/003).
2. **Seams** — `ProposalSource` + `ApprovalSink` interfaces + all four implementations
   (FR-004/005).
3. **Re-point proofread** onto the unified pipeline — parity, zero behavior change; delete the
   old path (FR-007).
4. **Wire translate** as the second source + mount overlay in bilingual (FR-006/008).
5. **Surface durable reviewed-status** in both UIs + mobile/a11y pass (FR-009/010).

---

## Constraints

### Compatibility / prompt-cache invariance

- The `MonolingualSink` writes only to local bundle state (`ReviewEvent.data`) — **no prompt
  change, no LLM call** → zero impact on the ADR-0021 prompt-cache invariance contract.
- `TranslateSource`/`ProofreadSource` call the **existing** `/api/translate` and `/api/proofread`
  endpoints with **unchanged request shapes** — no API or prompt changes in this spec.

### Migration safety

- v0.3 → v0.4 migration is lossless and read-backward-compatible; no destructive rewrite of
  existing bundles until the user saves. Migration tests use **inline factory fixtures** (mirror
  `bundle/migrate.test.ts` `v02Bundle()`), not external JSON; cover a bilingual-with-approvals
  v0.3 bundle and a monolingual-with-proofread v0.3 bundle.

### Performance

- Whole-doc translate now produces N proposals instead of one string; reuse the proofread
  whole-doc rail (already proven at current doc sizes). No virtualization in this spec.

### Dependencies

- Reuses: `buildHunks`/`buildDecorationSet`/the CM6 `proposalField` (`proofread-overlay.ts`),
  `useProofread` reducer, `ProposalRail`/`ProposalCard`/`ProofreadPopover`/`ProofreadToolbar`,
  `TranslationMemoryService` (`translation-memory.ts`), `useTMIngestion` alignment guard,
  `deriveSegments` + `paragraphId`, `migrateBundle`, the bilingual approve keymap.

---

## Non-Goals

- **S12 Step 3 — the feedback loop UI.** Recurrence counting + the "save this as a rule?"
  affordance that consumes `MonolingualSink`'s logged signal and writes the `prefer` policy /
  dictionary entry. The sink logs the signal now; the consumer is a separate spec. This is
  additive _on top of_ a finished machine — it does not fork the architecture.
- **Per-paragraph re-translate gutter (✦) in bilingual.** Bilingual translate stays whole-doc
  in this spec (mirrors today's "AI Draft" scope); a per-paragraph translate gesture is a
  follow-on.
- **New `prefer`/glossary policy work.** Shipped already in spec 056; not touched here.
- **FS-mode `review` persistence.** `bundle.proofread` was never persisted in FS mode (the
  `splitBundleSidecar` field whitelist excludes it and `sidecarSchema` is `.strict()`,
  `bundle/sidecar.ts:122-158`). `review` keeps the same posture — **IDB-only** in this spec, no
  regression. Extending the sidecar whitelist + `sidecarSchema` + bumping `SIDECAR_VERSION
1.0 → 1.1` for FS-mode review persistence is an explicit follow-up (consistent with ADR-0023,
  FS-mode is monolingual-only).
- **Cross-store reconciliation of TM (English-keyed) and dictionary (Kriolu-keyed).** The
  exploration's deepest open question; the sink contains the asymmetry but does not resolve it.

---

## Open Questions / Risks

1. **Reconcile-by-text vs reconcile-by-paragraphId.** Today bilingual reconciles stored
   segments to current paragraphs by _normalized text equality_ (`bundle/segments.ts:74-147`);
   the unified model keys review status by content-hash `paragraphId`. Editing a paragraph
   changes its hash → its status must downgrade `reviewed` → `edited` (handled in FR-009), but
   the implementation plan must define hash-stability behavior across whitespace-only edits and
   paragraph splits/merges. **Lead risk for Phase 1.**
2. **Approval gesture discoverability.** The existing bilingual approve is keyboard-only
   (`Cmd/Ctrl+Shift+Enter`, no button). Unifying it across modes may warrant a visible
   affordance; deferred to the implementation plan / design step, not blocking the model.
3. **`Segment.status` consumers.** Audit any reader of `target.segments[].status` outside the
   review path (e.g., version snapshots, exporters) before removing it from the review axis.

---

## References

- Origin / design: `docs/skrebe/30-research/editor-unification-exploration-2026-06-15.md`
- Canonical types: `packages/text-core/src/bundle/types.ts` (DocumentBundle, Segment,
  SegmentStatus, PersistedProofread, ReviewEvent), `bundle/segments.ts:40-63,74-147`,
  `tokenizer/paragraph-hash.ts:74-79`.
- Proposal/overlay machinery: `packages/skrebe-editor/src/editor/proofread-overlay.ts`
  (ProofreadHunk `:71-78`, ActiveProposal `:80-98`, buildHunks `:184-217`, buildDecorationSet
  `:382-431`), `hooks/useProofread.ts`, `proofread/service.ts`, `proofread/types.ts`.
- Bilingual path: `packages/skrebe-web/src/components/EditorView.tsx:178-231` (handleAutoTranslate),
  `skrebe-editor/src/hooks/useSegments.ts:135-153` (approveSegment),
  `controller/useSkrebeController.ts:260-279` (onReviewEvent), `hooks/useTMIngestion.ts:137-188`
  (handleApproval/upsert), `lib/storage/translation-memory.ts:30-60`,
  `editor/segment-decorations.ts`, `editor/extensions.ts:56,76-83,99-211`.
- Page wiring: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx:2121-2369,2543-2560`.
- Rail UI: `packages/skrebe-web/src/components/proofread/{ProposalRail,ProposalCard,ProofreadPopover,ProofreadToolbar}.tsx`,
  `lib/proofread/types.ts:52-76`.
