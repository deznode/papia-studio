# Suggest-to-Save Feedback Loop Specification

**Spec ID:** 059-suggest-to-save-feedback-loop
**Status:** In Progress
**Created:** 2026-07-22

---

## Status Note (reconciled 2026-08-23)

`Status: In Progress` is **correct and deliberate** — this is not stale bookkeeping.

Phase 1 (FR-001…FR-004 per FR-010) shipped in `71c936f` (#166); its acceptance
criteria are ticked above against verified code, with 8 suites / 80 tests green
under `packages/skrebe-web/src/lib/proofread/`. Phases 2 and 3 (FR-005…FR-009)
were never started — FR-010 gates them on Phase 1 showing a useful hit rate, and
that data has not been read yet.

Three Phase 1 criteria are deliberately left unchecked because they are genuinely
unmet, not merely unrecorded:

- **FR-003, "overridable via `papia.config.json`"** — the threshold is overridable
  only through a `selectReadyCandidates(stats, { threshold })` parameter. No
  `suggestToSave.threshold` field exists in the text-core config schema.
- **FR-004, "`suppressedAt`/`savedAsRuleAt` are durable (persisted)"** — both
  fields exist on `CorrectionStat` but `correction-stats.ts` documents them as
  "Phase 2+ only — always `undefined` in Phase 1 (no persistence wired yet)".
- **FR-010, Phase 1** — it requires FR-001 through FR-004, and the two gaps above
  leave FR-003/FR-004 incomplete. Its "surfaced via a dev/debug readout" clause
  _is_ met: `editor/[id]/page.tsx:808-816` runs a `NODE_ENV !== "production"`
  effect that `console.table`s `computeCorrectionStats` — the `CorrectionStat`
  reducer FR-004 names.

Do not tick these to make an audit quiet. Closing the first two is small work,
and FR-010 Phase 1 follows from them.

Note the readout prints _raw_ aggregates: it never applies
`selectReadyCandidates`' readiness gate (which has no caller outside its own
tests), so it does not yet answer the hit-rate question Phase 2 is gated on.
Reading that data against the gate is the open decision tracked as item 5 in
`arkhe/roadmap/next-actions.md`.

---

## Summary

S12 Step 3 of the editor-review-unification backlog (ADR-0029 / spec 058): turn accepted/rejected proofread corrections already logged in `bundle.reviewLog` into recurrence-gated, human-confirmed `prefer` glossary rules, never silently auto-writing by default, with an opt-in auto-write escape hatch gated at both the user-preference and project-config level.

---

## Functional Requirements

### FR-001: Reject-path event capture (new — not previously wired)

**Description:** Add a `type: "rejected"` `ReviewEvent` emission (mirroring the existing `MonolingualSink.onReviewed` accept-path emission at `sink.ts:113-133`) whenever a monolingual proofread proposal is discarded/rejected, carrying `data: { kind: "review-correction", paragraphId, before, after }`.
**Acceptance Criteria:**

- [x] Rejecting a proofread hunk appends a `ReviewEvent` with `type: "rejected"` to `bundle.reviewLog`
- [x] Payload shape matches the existing accept-path `ReviewCorrectionPayload` exactly (same fields, same `kind`)
- [x] No behavior change to the accept path (`type: "approved"`, not "accepted" — corrects the earlier design's naming assumption)

### FR-002: Token-swap reduction (matching logic)

**Description:** Reduce each `before`/`after` paragraph-correction pair to atomic token-level substitution candidates using the existing char-level `buildHunks` (`proofread-overlay.ts:184-214`), wrapped with word-boundary snapping.
**Acceptance Criteria:**

- [x] A new `toTokenSwap(hunk, paragraphText)` helper snaps hunk boundaries to whole-word edges
- [x] Multi-word spans (>2 tokens) are excluded from rule candidacy (structural rephrasing, not a spelling variant)
- [x] Matching key `(normBefore, normAfter)` is NFC-normalized + casefolded but **diacritic-sensitive** (ALUPEC accents are semantic — e.g. `mas`/`más`, `e`/`é` must not collapse)

### FR-003: Recurrence threshold + negative-signal suppression

**Description:** A candidate becomes "ready to save" once its `(normBefore, normAfter)` key has ≥N accepted occurrences across ≥2 distinct corrections (deduped on the token-swap key itself, not raw `paragraphId`, since `paragraphId = hash:offset` changes on every edit per Phase 0 confirmation). Any candidate with a matching `"rejected"` event is suppressed permanently.
**Acceptance Criteria:**

- [ ] Default N=3, overridable via `papia.config.json` (new optional field, e.g. `suggestToSave.threshold`)
- [x] A candidate with ≥1 rejected occurrence of the same key is never surfaced, regardless of accept count
- [x] Distinct-paragraph counting uses the token-swap key identity, not `paragraphId`, so re-editing one paragraph repeatedly doesn't inflate the count

### FR-004: `CorrectionStat` aggregation

**Description:** A pure reducer `computeCorrectionStats(reviewLog: ReviewEvent[]): CorrectionStat[]` computed over the existing `reviewLog`, not a new persisted mining pipeline.
**Acceptance Criteria:**

- [x] `CorrectionStat` shape: `{ normBefore, normAfter, count, paragraphIds, docIds, firstSeen, lastSeen, rejectedCount, suppressedAt?, savedAsRuleAt? }`
- [x] Computed on demand in v1 (no new IDB table); cross-document counting works within a single project's accumulated `reviewLog`(s)
- [ ] `suppressedAt`/`savedAsRuleAt` are durable (persisted) so dismissals and saves are never re-offered

### FR-005: Save-to-rule queue UI

**Description:** A badge ("N patterns ready to save as rules") in/near the existing Review Log panel (`ReviewEventRow.tsx`) opening a small queue listing each above-threshold `CorrectionStat`, with "Save as prefer rule" and "Dismiss" actions.
**Acceptance Criteria:**

- [ ] Badge only appears when ≥1 candidate clears the threshold and is not suppressed/saved
- [ ] "Save as prefer rule" opens `GlossaryEntryModal` prefilled with `source=normBefore`, `targets=[normAfter]`, `policy="prefer"`
- [ ] "Dismiss" sets `suppressedAt` and removes the candidate from the queue permanently
- [ ] Pull-based (surfaced passively), never an interrupting modal at correction-time

### FR-006: `GlossaryEntryModal` prefer-policy prefill

**Description:** Add an `initialPolicy?: GlossaryPolicy` prop to `GlossaryEntryModal` so it can open pre-selected on `prefer` (current default is `"should"` via `resolveInitialPolicy()`).
**Acceptance Criteria:**

- [ ] Passing `initialPolicy="prefer"` opens the modal with the prefer policy tab/state active
- [ ] Existing default behavior (no prop passed → `"should"`) is unchanged
- [ ] The modal remains the confirmation gate — no direct write bypasses it in manual mode

### FR-007: Scope boundary

**Description:** Recurrence counting and rule candidacy are project-scoped (matches `papia.glossary.json`'s scope), not per-document or global-across-projects. v1 covers monolingual-proofread `prefer` corrections only.
**Acceptance Criteria:**

- [ ] Candidates aggregate across all documents within one project (FS-mode project folder or one IDB-mode "local DB")
- [ ] Translate-provenance (bilingual, English→Kriolu) corrections are explicitly out of scope for this spec (different rule shape: `must`/`should` + English source key)

### FR-008: Auto-write opt-in setting (two-level gate)

**Description:** A local user preference (`db.userPreferences["glossaryAutoWrite"]: boolean`, default `false`) is the actual toggle; `papia.config.json` can carry an optional `autoWrite: { allowed: boolean }` project-level floor that forces auto-write off regardless of the personal preference.
**Acceptance Criteria:**

- [ ] Effective auto-write = `userPreferences.glossaryAutoWrite === true AND (papia.config.json.autoWrite?.allowed !== false)`
- [ ] Default state (no config, no preference set) is fully manual — matches the pre-existing "never auto-write" default
- [ ] `papia.config.json` schema change is additive (`autoWrite` optional field), no version bump, per Phase 0-confirmed precedent (`alupec` field pattern)

### FR-009: Auto-write provenance + visibility

**Description:** When the effective auto-write gate is on and a candidate clears FR-003's thresholds, the `prefer` entry is written directly (skipping the `GlossaryEntryModal` confirm step) but tagged with a distinct provenance marker, and a session/run summary is surfaced.
**Acceptance Criteria:**

- [ ] Auto-written `GlossaryEntry` records carry a marker (e.g. `origin: "auto"`) distinguishing them from manually-authored entries
- [ ] A visible summary surfaces after auto-write occurs (e.g. "3 rules auto-saved this session") — never silent
- [ ] Auto-written entries remain fully compatible with existing `checkPreferPolicy` lint/autofix (no schema fork)

### FR-010: Phased rollout

**Description:** Ship in phases to de-risk the core hypothesis (that real corrections produce recurring single-token swaps at a useful rate) before building UI.
**Acceptance Criteria:**

- [ ] Phase 1 (this spec's initial implementation target): FR-001 through FR-004 only — reject-path capture + token-swap reduction + `CorrectionStat` reducer, surfaced via a dev/debug readout, no end-user UI
- [ ] Phase 2 (follow-up): FR-005/FR-006 — the queue UI and modal prefill, gated on Phase 1 showing a useful hit rate
- [ ] Phase 3 (follow-up): FR-007/FR-008/FR-009 — auto-write setting and refinements

---

## Constraints & Assumptions

- **Never auto-write by default** — the two-level gate (FR-008) must default to fully manual; this is a hard constraint, not a preference, consistent with this project's consistency-first/defuse-first conventions.
- **Diacritic-sensitive matching** — ALUPEC orthography treats accents as semantic (e.g. `mas` vs `más`, `e` vs `é`); normalization must never fold these together.
- **No new ALUPEC linter rule registration** — `checkPreferPolicy` already picks up any `prefer` entry in the glossary automatically; this feature must not register a new rule into `ALL_ALUPEC_RULES` (avoids the double-fire class of bug seen before with `RULE_OWNED_TOKENS`).
- **`paragraphId` instability** — `paragraphId = hash:offset` changes whenever paragraph text is edited (Phase 0 confirmed); all recurrence/dedup logic must key on the token-swap identity, never on raw `paragraphId` counts.
- **v1 scope excludes translate-provenance corrections** — bilingual English→Kriolu corrections need a different rule shape (`must`/`should` + English source key) and are deferred to a future spec.

## UI Work Detection

`ui_work_detected = true` — requirements reference a modal (`GlossaryEntryModal`), a panel (Review Log), and a new queue component. See Phase 1 checkpoint for the design-route decision.
