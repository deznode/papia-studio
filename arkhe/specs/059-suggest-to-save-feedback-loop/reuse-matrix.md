# Suggest-to-Save Feedback Loop Component Reuse Matrix

**Spec:** 059-suggest-to-save-feedback-loop
**Analysis Date:** 2026-07-22

---

## Summary

| Decision | Count | Components                                                                                                                                                 |
| -------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REUSE    | 4     | `ReviewEvent`/`ReviewEventType` capture, `checkPreferPolicy`/glossary schema, `userPreferences` service, `MonolingualSink.onReviewed` accept-path emission |
| ENHANCE  | 4     | Reject-path emission, hunk-diff → token-swap reduction, `GlossaryEntryModal`, `ReviewEventRow`/Review Log panel                                            |
| CREATE   | 3     | `CorrectionStat` reducer + aggregation, save-to-rule queue UI, `papia.config.json` `autoWrite` block                                                       |

---

## REUSE - Use Existing As-Is

### `ReviewEvent` accept-path capture

**Location:** `packages/skrebe-editor/src/review/sink.ts:113-133` (`MonolingualSink.onReviewed`)
**Current Purpose:** On paragraph approval, emits `{ type: "approved", segmentId: paragraphId, data: { kind: "review-correction", paragraphId, before, after } }` into `bundle.reviewLog`.
**Why Reuse:** Capture already exists exactly where the design assumed — no new event-emission code needed for the accept path.

**Correction to earlier design:** the emitted `type` is `"approved"`, not `"accepted"` — spec/plan language must use the real literal.

### `prefer` glossary schema + `checkPreferPolicy`

**Location:** `packages/text-core/src/config/papia-glossary-schema.ts:15-33`, `packages/text-core/src/qc/glossary.ts:127+`
**Current Purpose:** `prefer`-policy entries (`source` = disfavored form, `targets[0]` = preferred) are already linted and autofixed via `data.expected`.
**Why Reuse:** This is the exact write target for saved rules — no schema or lint-logic changes needed, only a new writer that constructs `GlossaryEntry` objects matching this shape.

### `userPreferences` key/value store

**Location:** `packages/skrebe-web/src/lib/storage/db.ts:242`, `packages/skrebe-web/src/lib/storage/user-preferences.ts:15-33`
**Current Purpose:** Generic per-user `{key, value, updatedAt}` Dexie table; already used by spec 049's `translationContextCollections`.
**Why Reuse:** The local `glossaryAutoWrite: boolean` toggle follows this exact established pattern — no migration needed.

### `ReviewEvent`/`ReviewEventType` type definitions

**Location:** `packages/text-core/src/bundle/types.ts:259-283`
**Current Purpose:** `ReviewEventType` union already includes `"rejected"` as a literal; `ReviewEvent` shape (`id, type, timestamp, segmentId?, data?`) already supports arbitrary `data` payloads.
**Why Reuse:** The type system already anticipates a rejected-event; only the emission call site is missing (see ENHANCE below).

---

## ENHANCE - Extend Existing

### Reject-path emission (new gap found in Phase 0 — not in original design)

**Location:** `packages/skrebe-editor/src/review/sink.ts` (near `onReviewed`, no counterpart today)
**Current Purpose:** No code path constructs a `type: "rejected"` event with a `kind: "review-correction"` payload — `MonolingualSink` has no reject-side hook wired at all.
**Enhancement Needed:** Add an emission (e.g. `onRejected`/`onDiscarded`, whatever the reject-side proposal-sink call site is) that logs `{ type: "rejected", data: { kind: "review-correction", paragraphId, before, after } }` in the same shape as the accept path.
**Why Enhance:** Required for negative-signal suppression (never re-suggest a swap the user already rejected) — this is new capture work, not pure consumption. **This changes spec 059's scope slightly from the original design pass, which assumed both capture paths already existed.**

**Proposed Changes:**

- Locate the reject/discard call site in the monolingual proposal-review flow (sibling to `onReviewed`)
- Emit a matching `ReviewEvent` with `type: "rejected"`

### Hunk-diff → token-swap reduction

**Location:** `packages/skrebe-editor/src/editor/proofread-overlay.ts:184-214` (`buildHunks`, char-level via `fast-diff`)
**Current Purpose:** Coalesces character-level diff into contiguous del+ins hunks for the inline proofread-diff UI.
**Enhancement Needed:** `buildHunks` is character-level, not word/token-aware — needs a thin wrapper that snaps hunk boundaries to whole-word edges before treating a hunk as a candidate token-swap key.
**Why Enhance:** Avoids writing a new diff engine; only boundary-snapping logic is new.

**Proposed Changes:**

- Add a `toTokenSwap(hunk, paragraphText)` helper that expands/snaps `beforeStart`/`beforeEnd` to word boundaries and rejects multi-word (>2 token) spans from rule candidacy

### `GlossaryEntryModal`

**Location:** `packages/skrebe-web/src/components/Dictionary/GlossaryEntryModal.tsx`
**Current Purpose:** Add/edit/from-dictionary entry composer; accepts `initialSource?`/`initialTargets?`/`editingEntry?`, but `resolveInitialPolicy()` (178-188) defaults to `"should"` and has **no `initialPolicy` prop**.
**Enhancement Needed:** Add an `initialPolicy?: GlossaryPolicy` prop so the "save as prefer rule" entry point can open the modal pre-selected on `prefer` instead of the `should` default.
**Why Enhance:** Small, additive prop — avoids forking the modal or faking an `editingEntry` stub to force the policy tab.

### `ReviewEventRow` / Review Log panel

**Location:** `packages/skrebe-web/src/components/ReviewEventRow.tsx`
**Current Purpose:** Renders one `ReviewEvent` per row with generic `TYPE_LABELS` text (e.g. "Applied fix", "Segment approved"); has no awareness of `data.kind === "review-correction"` payloads and no recurrence-based UI.
**Enhancement Needed:** A new badge/entry-point ("N patterns ready to save as rules") hosted in or near this panel, opening the save-to-rule queue (see CREATE below).
**Why Enhance:** Reuses the existing panel's location in the UI rather than adding a wholly separate surface.

---

## CREATE - Build New

### `CorrectionStat` reducer + aggregation

**Why New:** No existing code aggregates `reviewLog` entries into recurrence counts; this is the core new logic of the feature.
**Similar Components Considered:**

- `checkPreferPolicy` — lints existing glossary entries, doesn't derive candidates from usage history.
  **Proposed Design:** Pure function `computeCorrectionStats(reviewLog: ReviewEvent[]): CorrectionStat[]` — reduces accept/reject events to token-swap keys `(normBefore, normAfter)`, dedupes on that key (not raw `paragraphId`, which is unstable per Phase 0 confirmation), tracks count/span/reject-count/suppressed/saved flags.

### Save-to-rule queue UI

**Why New:** No existing component surfaces "candidate rules ready for confirmation."
**Similar Components Considered:**

- Existing monolingual proofread proposal queue — closest analog in interaction pattern (review each candidate, accept/dismiss), but operates on different data (live AI proposals, not historical stats).
  **Proposed Design:** A small list/queue view (rail or modal-launched) listing each `CorrectionStat` candidate above threshold, with "Save as prefer rule" (→ `GlossaryEntryModal` prefill) and "Dismiss" (→ `suppressedAt`) actions.

### `papia.config.json` `autoWrite` block

**Why New:** No existing config field for this; Phase 0 confirmed additive optional fields are the established extension pattern (e.g. `alupec: alupecConfigSchema.optional()`).
**Proposed Design:** `autoWrite: z.object({ allowed: z.boolean() }).strict().optional()` in `packages/text-core/src/config/schema.ts`, read alongside the local `userPreferences.glossaryAutoWrite` toggle to compute the effective auto-write gate.

---

## Integration Points

| Existing Component                     | Integration Type                         | Notes                                                             |
| -------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------- |
| `MonolingualSink.onReviewed` (sink.ts) | Extends (sibling reject-path hook added) | Accept path reused as-is; reject path is new                      |
| `ReviewEvent`/`bundle.reviewLog`       | Read by `computeCorrectionStats`         | Read-only consumption, no shape changes                           |
| `buildHunks` (proofread-overlay.ts)    | Wrapped by new `toTokenSwap` helper      | Char-level output adapted to word-boundary keys                   |
| `checkPreferPolicy` / glossary lint    | Called by                                | New `prefer` entries flow through unchanged existing lint/autofix |
| `GlossaryEntryModal`                   | Extended (new prop)                      | Prefilled from a `CorrectionStat` candidate                       |
| `ReviewEventRow` / Review Log panel    | Extended (new badge)                     | Entry point into the new queue UI                                 |
| `userPreferences` service              | New key (`glossaryAutoWrite`)            | Same read/write pattern as spec 049                               |
| `papia.config.json` schema             | New optional field (`autoWrite`)         | Additive, no version bump per existing precedent                  |
